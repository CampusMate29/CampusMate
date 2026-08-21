import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

const createOrderSchema = z.object({
  requestId: z.string().uuid(),
  paymentType: z.enum(["advance", "final"]),
});

const verifyPaymentSchema = z.object({
  paymentId: z.string().uuid(),
  razorpayOrderId: z.string().min(1),
  razorpayPaymentId: z.string().min(1),
  razorpaySignature: z.string().min(1),
});

const downloadSchema = z.object({
  fileId: z.string().uuid(),
});

async function hmacSha256Hex(secret: string, value: string) {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(value));
  return Array.from(new Uint8Array(signature), (byte) => byte.toString(16).padStart(2, "0")).join(
    "",
  );
}

export const createRazorpayOrder = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((data: unknown) => createOrderSchema.parse(data))
  .handler(async ({ data, context }) => {
    const keyId = process.env["RAZORPAY_KEY_ID"];
    const secret = process.env["RAZORPAY_KEY_SECRET"];
    if (!keyId || !secret) throw new Error("Razorpay server credentials are not configured.");

    const { data: request, error: requestError } = await supabaseAdmin
      .from("requests")
      .select("id,user_id,final_price,status,advance_percent")
      .eq("id", data.requestId)
      .eq("user_id", context.userId)
      .maybeSingle();
    if (requestError || !request) throw new Error("Request not found.");

    if (!request.final_price || request.final_price <= 0)
      throw new Error("A confirmed price is required before payment.");
    if (
      ![
        "price_confirmed",
        "awaiting_advance",
        "in_progress",
        "review",
        "completed",
        "awaiting_final_payment",
      ].includes(request.status)
    ) {
      throw new Error("This request is not ready for payment.");
    }

    const { data: payments, error: paymentsError } = await supabaseAdmin
      .from("payments")
      .select("amount,status,type")
      .eq("request_id", request.id)
      .eq("user_id", context.userId);
    if (paymentsError) throw paymentsError;

    const paid = (payments ?? [])
      .filter((payment) => payment.status === "paid")
      .reduce((sum, payment) => sum + Number(payment.amount), 0);
    const outstanding = Math.max(0, Number(request.final_price) - paid);
    if (outstanding <= 0) throw new Error("This request is already fully paid.");

    const advanceTarget = Math.min(
      outstanding,
      Math.max(
        1,
        Number((Number(request.final_price) * Number(request.advance_percent ?? 40)) / 100),
      ),
    );
    const amount = data.paymentType === "advance" ? advanceTarget : outstanding;
    if (amount <= 0) throw new Error("No payment is currently due.");

    const { data: payment, error: paymentError } = await supabaseAdmin
      .from("payments")
      .insert({
        request_id: request.id,
        user_id: context.userId,
        type: data.paymentType,
        amount,
        status: "pending",
      })
      .select("id,amount,type,status")
      .single();
    if (paymentError || !payment)
      throw paymentError ?? new Error("Could not create payment record.");

    const auth = btoa(`${keyId}:${secret}`);
    const razorpayResponse = await fetch("https://api.razorpay.com/v1/orders", {
      method: "POST",
      headers: {
        Authorization: `Basic ${auth}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        amount: Math.round(amount * 100),
        currency: "INR",
        receipt: `CM-${payment.id.slice(0, 22)}`,
        notes: {
          request_id: request.id,
          user_id: context.userId,
          payment_type: data.paymentType,
        },
      }),
    });

    if (!razorpayResponse.ok) {
      await supabaseAdmin.from("payments").update({ status: "failed" }).eq("id", payment.id);
      throw new Error(`Razorpay order creation failed (${razorpayResponse.status}).`);
    }

    const order = (await razorpayResponse.json()) as {
      id: string;
      amount: number;
      currency: string;
    };
    await supabaseAdmin
      .from("payments")
      .update({ razorpay_order_id: order.id })
      .eq("id", payment.id);

    return {
      paymentId: payment.id,
      orderId: order.id,
      amount: order.amount,
      currency: order.currency,
      keyId,
      name: "CampusMate",
      description: `${data.paymentType === "advance" ? "Advance" : "Full / remaining"} payment for request AXM-${request.id.slice(0, 6).toUpperCase()}`,
    };
  });

export const verifyRazorpayPayment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((data: unknown) => verifyPaymentSchema.parse(data))
  .handler(async ({ data, context }) => {
    const secret = process.env["RAZORPAY_KEY_SECRET"];
    if (!secret) throw new Error("Razorpay server credentials are not configured.");

    const { data: payment, error: paymentError } = await supabaseAdmin
      .from("payments")
      .select("id,request_id,user_id,status,razorpay_order_id,amount,type")
      .eq("id", data.paymentId)
      .eq("user_id", context.userId)
      .maybeSingle();
    if (paymentError || !payment) throw new Error("Payment record not found.");
    if (payment.status === "paid") return { ok: true };
    if (payment.razorpay_order_id !== data.razorpayOrderId)
      throw new Error("Payment order mismatch.");

    const expectedSignature = await hmacSha256Hex(
      secret,
      `${data.razorpayOrderId}|${data.razorpayPaymentId}`,
    );
    if (expectedSignature !== data.razorpaySignature) {
      await supabaseAdmin.from("payments").update({ status: "failed" }).eq("id", payment.id);
      throw new Error("Payment signature verification failed.");
    }

    const { error: updateError } = await supabaseAdmin
      .from("payments")
      .update({
        status: "paid",
        razorpay_payment_id: data.razorpayPaymentId,
        razorpay_signature: data.razorpaySignature,
        paid_at: new Date().toISOString(),
      })
      .eq("id", payment.id)
      .eq("user_id", context.userId);

    if (updateError) throw updateError;
    return { ok: true };
  });

export const getDeliverableDownloadUrl = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((data: unknown) => downloadSchema.parse(data))
  .handler(async ({ data, context }) => {
    const { data: file, error: fileError } = await supabaseAdmin
      .from("request_files")
      .select("id,request_id,file_name,storage_path,storage_bucket,is_deliverable")
      .eq("id", data.fileId)
      .eq("is_deliverable", true)
      .maybeSingle();
    if (fileError || !file) throw new Error("Completed file not found.");

    const { data: request, error: requestError } = await supabaseAdmin
      .from("requests")
      .select("id,user_id,final_price,status")
      .eq("id", file.request_id)
      .maybeSingle();
    if (requestError || !request) throw new Error("You do not have access to this file.");

    const isOwner = request.user_id === context.userId;
    let isAdminCaller = false;
    if (!isOwner) {
      const { data: callerProfile } = await supabaseAdmin
        .from("profiles")
        .select("role")
        .eq("id", context.userId)
        .maybeSingle();
      isAdminCaller = callerProfile?.role === "admin";
    }
    if (!isOwner && !isAdminCaller) throw new Error("You do not have access to this file.");

    // The "pay to unlock" gate only applies to the student. Admins can
    // always retrieve what they uploaded, e.g. to verify it after upload.
    if (!isAdminCaller) {
      if (!request.final_price || request.final_price <= 0)
        throw new Error("This work is not ready for download.");

      const { data: payments, error: paymentsError } = await supabaseAdmin
        .from("payments")
        .select("amount,status")
        .eq("request_id", request.id)
        .eq("user_id", request.user_id);
      if (paymentsError) throw paymentsError;

      const paid = (payments ?? [])
        .filter((payment) => payment.status === "paid")
        .reduce((sum, payment) => sum + Number(payment.amount), 0);
      if (paid < Number(request.final_price))
        throw new Error("Final payment is required before this download is unlocked.");
    }

    const { data: signed, error: signedError } = await supabaseAdmin.storage
      .from(file.storage_bucket || "completed-work")
      .createSignedUrl(file.storage_path, 300);
    if (signedError || !signed?.signedUrl)
      throw signedError ?? new Error("Could not create download link.");

    return { fileName: file.file_name, url: signed.signedUrl };
  });

// Lets the Support Team (and the student who uploaded them) open the
// reference material/attachments a student submitted with a request.
// These live in the private "request-files" bucket with is_deliverable =
// false, and previously had no download path anywhere in the UI even
// though admins clearly need to see what a student attached. Unlike
// getDeliverableDownloadUrl, there's no "pay to unlock" gate here — this is
// the student's own reference material, not a paid deliverable.
export const getReferenceFileDownloadUrl = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((data: unknown) => downloadSchema.parse(data))
  .handler(async ({ data, context }) => {
    const { data: file, error: fileError } = await supabaseAdmin
      .from("request_files")
      .select("id,request_id,file_name,storage_path,storage_bucket,is_deliverable,uploaded_by")
      .eq("id", data.fileId)
      .eq("is_deliverable", false)
      .maybeSingle();
    if (fileError || !file) throw new Error("File not found.");

    const { data: request, error: requestError } = await supabaseAdmin
      .from("requests")
      .select("id,user_id")
      .eq("id", file.request_id)
      .maybeSingle();
    if (requestError || !request) throw new Error("You do not have access to this file.");

    const isOwner = request.user_id === context.userId || file.uploaded_by === context.userId;
    let isAdminCaller = false;
    if (!isOwner) {
      const { data: callerProfile } = await supabaseAdmin
        .from("profiles")
        .select("role")
        .eq("id", context.userId)
        .maybeSingle();
      isAdminCaller = callerProfile?.role === "admin";
    }
    if (!isOwner && !isAdminCaller) throw new Error("You do not have access to this file.");

    const { data: signed, error: signedError } = await supabaseAdmin.storage
      .from(file.storage_bucket || "request-files")
      .createSignedUrl(file.storage_path, 300);
    if (signedError || !signed?.signedUrl)
      throw signedError ?? new Error("Could not create download link.");

    return { fileName: file.file_name, url: signed.signedUrl };
  });

const createResourceOrderSchema = z.object({
  resourceId: z.string().uuid(),
});

const verifyResourcePaymentSchema = z.object({
  purchaseId: z.string().uuid(),
  razorpayOrderId: z.string().min(1),
  razorpayPaymentId: z.string().min(1),
  razorpaySignature: z.string().min(1),
});

const resourceDownloadSchema = z.object({
  fileId: z.string().uuid(),
});

export const createResourceOrder = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((data: unknown) => createResourceOrderSchema.parse(data))
  .handler(async ({ data, context }) => {
    const keyId = process.env["RAZORPAY_KEY_ID"];
    const secret = process.env["RAZORPAY_KEY_SECRET"];
    if (!keyId || !secret) throw new Error("Razorpay server credentials are not configured.");

    const { data: resource, error: resourceError } = await supabaseAdmin
      .from("resources")
      .select("id,title,price,visibility,is_published")
      .eq("id", data.resourceId)
      .eq("is_published", true)
      .maybeSingle();
    if (resourceError || !resource) throw new Error("Resource not found.");
    if (resource.visibility !== "paid" || !resource.price || resource.price <= 0)
      throw new Error("This resource does not require payment.");

    const { data: existing } = await supabaseAdmin
      .from("resource_purchases")
      .select("id,status")
      .eq("resource_id", resource.id)
      .eq("user_id", context.userId)
      .maybeSingle();
    if (existing?.status === "paid") throw new Error("You already own this resource.");

    // Amount is always the resource's current price — never accepted from
    // the client.
    const amount = Number(resource.price);

    const { data: purchase, error: purchaseError } = await supabaseAdmin
      .from("resource_purchases")
      .upsert(
        {
          ...(existing?.id ? { id: existing.id } : {}),
          resource_id: resource.id,
          user_id: context.userId,
          amount,
          status: "pending",
        },
        { onConflict: "resource_id,user_id" },
      )
      .select("id,amount")
      .single();
    if (purchaseError || !purchase)
      throw purchaseError ?? new Error("Could not create purchase record.");

    const auth = btoa(`${keyId}:${secret}`);
    const razorpayResponse = await fetch("https://api.razorpay.com/v1/orders", {
      method: "POST",
      headers: {
        Authorization: `Basic ${auth}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        amount: Math.round(amount * 100),
        currency: "INR",
        receipt: `CM-RES-${purchase.id.slice(0, 18)}`,
        notes: {
          resource_id: resource.id,
          user_id: context.userId,
        },
      }),
    });

    if (!razorpayResponse.ok) {
      await supabaseAdmin
        .from("resource_purchases")
        .update({ status: "failed" })
        .eq("id", purchase.id);
      throw new Error(`Razorpay order creation failed (${razorpayResponse.status}).`);
    }

    const order = (await razorpayResponse.json()) as {
      id: string;
      amount: number;
      currency: string;
    };
    await supabaseAdmin
      .from("resource_purchases")
      .update({ razorpay_order_id: order.id })
      .eq("id", purchase.id);

    return {
      purchaseId: purchase.id,
      orderId: order.id,
      amount: order.amount,
      currency: order.currency,
      keyId,
      name: "CampusMate",
      description: `Unlock "${resource.title}"`,
    };
  });

export const verifyResourcePayment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((data: unknown) => verifyResourcePaymentSchema.parse(data))
  .handler(async ({ data, context }) => {
    const secret = process.env["RAZORPAY_KEY_SECRET"];
    if (!secret) throw new Error("Razorpay server credentials are not configured.");

    const { data: purchase, error: purchaseError } = await supabaseAdmin
      .from("resource_purchases")
      .select("id,resource_id,user_id,status,razorpay_order_id")
      .eq("id", data.purchaseId)
      .eq("user_id", context.userId)
      .maybeSingle();
    if (purchaseError || !purchase) throw new Error("Purchase record not found.");
    if (purchase.status === "paid") return { ok: true };
    if (purchase.razorpay_order_id !== data.razorpayOrderId)
      throw new Error("Payment order mismatch.");

    const expectedSignature = await hmacSha256Hex(
      secret,
      `${data.razorpayOrderId}|${data.razorpayPaymentId}`,
    );
    if (expectedSignature !== data.razorpaySignature) {
      await supabaseAdmin
        .from("resource_purchases")
        .update({ status: "failed" })
        .eq("id", purchase.id);
      throw new Error("Payment signature verification failed.");
    }

    const { error: updateError } = await supabaseAdmin
      .from("resource_purchases")
      .update({
        status: "paid",
        razorpay_payment_id: data.razorpayPaymentId,
        razorpay_signature: data.razorpaySignature,
        paid_at: new Date().toISOString(),
      })
      .eq("id", purchase.id)
      .eq("user_id", context.userId);

    if (updateError) throw updateError;
    return { ok: true };
  });

export const getResourceDownloadUrl = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((data: unknown) => resourceDownloadSchema.parse(data))
  .handler(async ({ data, context }) => {
    const { data: file, error: fileError } = await supabaseAdmin
      .from("resource_files")
      .select("id,resource_id,file_name,storage_path")
      .eq("id", data.fileId)
      .maybeSingle();
    if (fileError || !file) throw new Error("File not found.");

    const { data: resource, error: resourceError } = await supabaseAdmin
      .from("resources")
      .select("id,visibility,is_published")
      .eq("id", file.resource_id)
      .maybeSingle();
    if (resourceError || !resource || !resource.is_published)
      throw new Error("You do not have access to this file.");

    if (resource.visibility !== "free") {
      const { data: callerProfile } = await supabaseAdmin
        .from("profiles")
        .select("role")
        .eq("id", context.userId)
        .maybeSingle();
      const isAdminCaller = callerProfile?.role === "admin";

      if (!isAdminCaller) {
        const { data: purchase } = await supabaseAdmin
          .from("resource_purchases")
          .select("status")
          .eq("resource_id", resource.id)
          .eq("user_id", context.userId)
          .maybeSingle();
        if (purchase?.status !== "paid")
          throw new Error("Payment is required to unlock this resource.");
      }
    }

    const { data: signed, error: signedError } = await supabaseAdmin.storage
      .from("resource-files")
      .createSignedUrl(file.storage_path, 300);
    if (signedError || !signed?.signedUrl)
      throw signedError ?? new Error("Could not create download link.");

    return { fileName: file.file_name, url: signed.signedUrl };
  });
