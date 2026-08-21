import {
  createRazorpayOrder,
  createResourceOrder,
  verifyRazorpayPayment,
  verifyResourcePayment,
} from "@/lib/payment.functions";
import { loadRazorpay } from "@/lib/razorpay";
import type { Request, Resource } from "@/lib/types";

export function computePaymentAmounts(request: Request) {
  const totalPrice = request.final_price ?? 0;
  const advancePercent = request.advance_percent ?? 40;
  const advanceAmount = Math.round(totalPrice * (advancePercent / 100) * 100) / 100;
  return { totalPrice, advancePercent, advanceAmount };
}

/**
 * One implementation of "create the order, open Razorpay, verify server-side,
 * update Supabase" — used by both the request-creation page (pay immediately
 * after submitting) and the request-detail page (pay later from the
 * dashboard), so the two entry points can never drift out of sync.
 */
export async function initiateRazorpayPayment(opts: {
  request: Request;
  userId: string;
  profile?: { full_name?: string | null; email?: string | null; phone?: string | null } | null;
  paymentType: "advance" | "final";
  totalPaid: number;
  hasDeliverable: boolean;
  onSuccess: () => void | Promise<void>;
  onError: (message: string) => void;
  onSettled: () => void;
}): Promise<void> {
  const {
    request,
    userId,
    profile,
    paymentType,
    totalPaid,
    hasDeliverable,
    onSuccess,
    onError,
    onSettled,
  } = opts;

  if (!request.final_price || request.final_price <= 0) {
    onError("This request does not have a confirmed price yet.");
    onSettled();
    return;
  }

  const { totalPrice, advanceAmount } = computePaymentAmounts(request);
  const outstanding = Math.max(Math.round((totalPrice - totalPaid) * 100) / 100, 0);
  const amount = paymentType === "advance" ? advanceAmount : outstanding;

  if (amount <= 0) {
    onError("There is nothing left to pay on this request.");
    onSettled();
    return;
  }

  try {
    await loadRazorpay();
    const order = await createRazorpayOrder({ data: { requestId: request.id, paymentType } });
    if (!window.Razorpay) throw new Error("Razorpay checkout is unavailable.");

    const checkout = new window.Razorpay({
      key: order.keyId,
      amount: order.amount,
      currency: order.currency,
      name: order.name,
      description: order.description,
      order_id: order.orderId,
      prefill: {
        ...(profile?.full_name ? { name: profile.full_name } : {}),
        ...(profile?.email ? { email: profile.email } : {}),
        ...(profile?.phone ? { contact: profile.phone } : {}),
      },
      theme: { color: "#C18A4D" },
      handler: async (response) => {
        try {
          await verifyRazorpayPayment({
            data: {
              paymentId: order.paymentId,
              razorpayOrderId: response.razorpay_order_id,
              razorpayPaymentId: response.razorpay_payment_id,
              razorpaySignature: response.razorpay_signature,
            },
          });
          await onSuccess();
        } catch (verificationError) {
          onError(
            verificationError instanceof Error
              ? verificationError.message
              : "Payment verification failed.",
          );
        } finally {
          onSettled();
        }
      },
      modal: { ondismiss: () => onSettled() },
    });
    checkout.open();
  } catch (paymentError) {
    onError(paymentError instanceof Error ? paymentError.message : "Could not start payment.");
    onSettled();
  }
}

/**
 * Same "create the order, open Razorpay, verify server-side" pattern as
 * initiateRazorpayPayment above, but for one-time resource purchases rather
 * than request advance/final payments.
 */
export async function initiateResourcePayment(opts: {
  resource: Resource;
  userId: string;
  profile?: { full_name?: string | null; email?: string | null; phone?: string | null } | null;
  onSuccess: () => void | Promise<void>;
  onError: (message: string) => void;
  onSettled: () => void;
}): Promise<void> {
  const { resource, userId, profile, onSuccess, onError, onSettled } = opts;

  if (!resource.price || resource.price <= 0) {
    onError("This resource does not require payment.");
    onSettled();
    return;
  }

  try {
    await loadRazorpay();
    const order = await createResourceOrder({ data: { resourceId: resource.id } });
    if (!window.Razorpay) throw new Error("Razorpay checkout is unavailable.");

    const checkout = new window.Razorpay({
      key: order.keyId,
      amount: order.amount,
      currency: order.currency,
      name: order.name,
      description: order.description,
      order_id: order.orderId,
      prefill: {
        ...(profile?.full_name ? { name: profile.full_name } : {}),
        ...(profile?.email ? { email: profile.email } : {}),
        ...(profile?.phone ? { contact: profile.phone } : {}),
      },
      theme: { color: "#C18A4D" },
      handler: async (response) => {
        try {
          await verifyResourcePayment({
            data: {
              purchaseId: order.purchaseId,
              razorpayOrderId: response.razorpay_order_id,
              razorpayPaymentId: response.razorpay_payment_id,
              razorpaySignature: response.razorpay_signature,
            },
          });
          await onSuccess();
        } catch (verificationError) {
          onError(
            verificationError instanceof Error
              ? verificationError.message
              : "Payment verification failed.",
          );
        } finally {
          onSettled();
        }
      },
      modal: { ondismiss: () => onSettled() },
    });
    checkout.open();
  } catch (paymentError) {
    onError(paymentError instanceof Error ? paymentError.message : "Could not start payment.");
    onSettled();
  }
}
