import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  CircleDollarSign,
  Clock3,
  CreditCard,
  Download,
  FileArchive,
  FileText,
  LockKeyhole,
  MessageCircle,
  Paperclip,
  Pencil,
  Send,
  ShieldCheck,
  Upload,
  X,
  XCircle,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { Badge, Button, Card, Field, Input, Select, Textarea, Toast } from "@/components/ui";
import { supabase } from "@/integrations/supabase/client";
import {
  formatCurrency,
  formatDate,
  formatDateTime,
  isRequestEditable,
  STATUS_COLORS,
  STATUS_LABELS,
  STATUS_ORDER,
} from "@/lib/constants";
import type {
  Category,
  Payment,
  Request,
  RequestFile,
  RequestMessage,
  RequestStatus,
  Service,
  StatusHistory,
} from "@/lib/types";
import { useAuth } from "@/context/AuthContext";
import { getDeliverableDownloadUrl, getReferenceFileDownloadUrl } from "@/lib/payment.functions";
import { initiateRazorpayPayment } from "@/lib/payment-flow";
import { sanitizeStorageFileName } from "@/lib/storage-paths";
import { useRealtimeRefresh } from "@/lib/useRealtimeRefresh";
import type { PriorityLevel } from "@/lib/types";
import { RequestEditDrawer } from "@/components/RequestEditDrawer";

export const Route = createFileRoute("/request/$requestId")({
  head: () => ({
    meta: [
      { title: "Request Details | CampusMate" },
      {
        name: "description",
        content: "Review request details, status, pricing, payments and delivery.",
      },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: RequestDetailPage,
});

const ADMIN_NEXT_STATUSES: RequestStatus[] = [
  "submitted",
  "under_review",
  "price_confirmed",
  "awaiting_advance",
  "in_progress",
  "review",
  "completed",
  "awaiting_final_payment",
  "delivered",
  "rejected",
  "cancelled",
];

function RequestDetailPage() {
  const { user, profile, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const { requestId } = Route.useParams();
  const isAdmin = profile?.role === "admin";

  const [request, setRequest] = useState<Request | null>(null);
  const [service, setService] = useState<Service | null>(null);
  const [category, setCategory] = useState<Category | null>(null);
  const [services, setServices] = useState<Service[]>([]);
  const [messages, setMessages] = useState<RequestMessage[]>([]);
  const [history, setHistory] = useState<StatusHistory[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [files, setFiles] = useState<RequestFile[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [paying, setPaying] = useState<"advance" | "final" | null>(null);
  const [uploading, setUploading] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [cancelReason, setCancelReason] = useState("");
  const [showCancel, setShowCancel] = useState(false);
  const [negotiationLow, setNegotiationLow] = useState("");
  const [negotiationHigh, setNegotiationHigh] = useState("");
  const [negotiationNote, setNegotiationNote] = useState("");
  const [showNegotiation, setShowNegotiation] = useState(false);
  const [showQuoteReject, setShowQuoteReject] = useState(false);
  const [quoteRejectReason, setQuoteRejectReason] = useState("");
  const [showEdit, setShowEdit] = useState(false);
  const [adminPrice, setAdminPrice] = useState("");
  const [adminStatus, setAdminStatus] = useState<RequestStatus>("under_review");
  const [adminNote, setAdminNote] = useState("");
  const [showAdminCancel, setShowAdminCancel] = useState(false);
  const [message, setMessage] = useState("");
  const [sendingMessage, setSendingMessage] = useState(false);

  const load = async () => {
    if (!user) return;
    setLoading(true);
    setError("");

    try {
      const requestQuery = isAdmin
        ? supabase.from("requests").select("*").eq("id", requestId).maybeSingle()
        : supabase
            .from("requests")
            .select("*")
            .eq("id", requestId)
            .eq("user_id", user.id)
            .maybeSingle();

      const paymentsQuery = isAdmin
        ? supabase
            .from("payments")
            .select("*")
            .eq("request_id", requestId)
            .order("created_at", { ascending: true })
        : supabase
            .from("payments")
            .select("*")
            .eq("request_id", requestId)
            .eq("user_id", user.id)
            .order("created_at", { ascending: true });

      const [
        requestResult,
        messageResult,
        historyResult,
        paymentResult,
        fileResult,
        servicesResult,
        categoriesResult,
      ] = await Promise.all([
        requestQuery,
        supabase
          .from("request_messages")
          .select("*")
          .eq("request_id", requestId)
          .order("created_at", { ascending: true }),
        supabase
          .from("status_history")
          .select("*")
          .eq("request_id", requestId)
          .order("created_at", { ascending: true }),
        paymentsQuery,
        supabase
          .from("request_files")
          .select("*")
          .eq("request_id", requestId)
          .order("created_at", { ascending: true }),
        supabase.from("services").select("*").eq("is_active", true).order("name"),
        supabase.from("categories").select("*"),
      ]);

      if (requestResult.error || !requestResult.data) {
        setError(
          requestResult.error?.message ??
            "This request could not be found or you do not have access to it.",
        );
        setRequest(null);
        setLoading(false);
        return;
      }

      const row = requestResult.data as Request;
      setRequest(row);
      setMessages((messageResult.data as RequestMessage[] | null) ?? []);
      setHistory((historyResult.data as StatusHistory[] | null) ?? []);
      setPayments((paymentResult.data as Payment[] | null) ?? []);
      setFiles((fileResult.data as RequestFile[] | null) ?? []);
      setServices((servicesResult.data as Service[] | null) ?? []);
      setAdminPrice(row.final_price?.toString() ?? row.budget?.toString() ?? "");
      setAdminStatus(row.status);
      const currentServices = (servicesResult.data as Service[] | null) ?? [];
      const currentCategories = (categoriesResult.data as Category[] | null) ?? [];
      const matchedService = currentServices.find((item) => item.id === row.service_id) ?? null;
      setService(matchedService);
      setCategory(
        matchedService
          ? (currentCategories.find((c) => c.id === matchedService.category_id) ?? null)
          : null,
      );
      setLoading(false);
    } catch (loadException) {
      // A rejected promise here (network drop, request timeout) previously
      // left the page stuck on its skeleton forever with no way to recover
      // short of a manual refresh — surface it and let the retry button
      // call load() again instead.
      setError(
        loadException instanceof Error ? loadException.message : "Could not load this request.",
      );
      setLoading(false);
    }
  };

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      void navigate({ to: "/auth", search: { mode: "login" } });
      return;
    }
    void load();
    // requestId, user and admin role define the data boundary.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authLoading, requestId, user, isAdmin]);

  // Keeps this exact request's status, payments, messages, and deliverable
  // files in sync live — e.g. the student sees the admin's price/status
  // change appear immediately, and the admin sees a payment land the moment
  // it's verified, without either side refreshing. Split into two channels
  // because `requests` is keyed by `id` while the child tables are keyed by
  // the `request_id` foreign column — one filter string can't cover both.
  useRealtimeRefresh(["requests"], () => void load(), {
    enabled: !!user,
    filter: `id=eq.${requestId}`,
  });
  useRealtimeRefresh(
    ["payments", "request_files", "request_messages", "status_history"],
    () => void load(),
    { enabled: !!user, filter: `request_id=eq.${requestId}` },
  );

  const canStudentEdit = !!request && isRequestEditable(request.status);
  const canStudentCancel =
    !!request &&
    ![
      "in_progress",
      "review",
      "completed",
      "awaiting_final_payment",
      "delivered",
      "cancelled",
      "rejected",
    ].includes(request.status);
  const canNegotiate =
    !!request &&
    ["submitted", "under_review", "price_confirmed"].includes(request.status) &&
    category?.slug === "academic-projects";

  const totalPaid = useMemo(
    () =>
      payments
        .filter((payment) => payment.status === "paid")
        .reduce((sum, payment) => sum + Number(payment.amount), 0),
    [payments],
  );
  const totalPrice = Number(request?.final_price ?? 0);
  const advanceAmount = useMemo(
    () =>
      Math.min(
        Math.max(1, (totalPrice * Number(request?.advance_percent ?? 40)) / 100),
        Math.max(0, totalPrice - totalPaid),
      ),
    [request?.advance_percent, totalPaid, totalPrice],
  );
  const outstanding = Math.max(0, totalPrice - totalPaid);
  const hasDeliverable = files.some((file) => file.is_deliverable);

  const initializeEdit = () => {
    setError("");
    setShowEdit(true);
  };

  const confirmQuote = async () => {
    if (!request) return;
    setSaving(true);
    setError("");
    const { error: rpcError } = await supabase.rpc("confirm_request_quote", {
      p_request_id: request.id,
    });
    if (rpcError) setError(rpcError.message);
    else setToast("Quote confirmed. Choose how much you want to pay.");
    await load();
    setSaving(false);
  };

  const rejectQuote = async () => {
    if (!request || !quoteRejectReason.trim()) {
      setError("Please explain why you want to reject the quote.");
      return;
    }
    setSaving(true);
    setError("");
    const { error: rpcError } = await supabase.rpc("reject_request_quote", {
      p_request_id: request.id,
      p_reason: quoteRejectReason.trim(),
    });
    if (rpcError) setError(rpcError.message);
    else {
      setShowQuoteReject(false);
      setQuoteRejectReason("");
      setToast("Quote rejected.");
    }
    await load();
    setSaving(false);
  };

  const cancelAsStudent = async () => {
    if (!request || !user || !cancelReason.trim()) {
      setError("Please explain why you want to cancel the request.");
      return;
    }
    setSaving(true);
    setError("");

    const { error: rpcError } = await supabase.rpc("cancel_request", {
      p_request_id: request.id,
      p_reason: cancelReason.trim(),
    });
    if (rpcError) setError(rpcError.message);
    else {
      setShowCancel(false);
      setCancelReason("");
      setToast("Request cancelled. The Support Team has been notified.");
    }
    await load();
    setSaving(false);
  };

  const submitNegotiation = async () => {
    if (!request) return;
    const low = Number(negotiationLow);
    const high = Number(negotiationHigh);
    if (!Number.isFinite(low) || !Number.isFinite(high) || low < 0 || high < low) {
      setError("Enter a valid price range.");
      return;
    }
    if (!negotiationNote.trim()) {
      setError("Please explain the budget or pricing context.");
      return;
    }
    setSaving(true);
    setError("");
    const { error: rpcError } = await supabase.rpc("negotiate_request", {
      p_request_id: request.id,
      p_price_low: low,
      p_price_high: high,
      p_note: negotiationNote.trim(),
    });
    if (rpcError) setError(rpcError.message);
    else {
      setShowNegotiation(false);
      setNegotiationLow("");
      setNegotiationHigh("");
      setNegotiationNote("");
      setToast("Pricing request sent to the Support Team.");
    }
    await load();
    setSaving(false);
  };

  const startPayment = async (paymentType: "advance" | "final") => {
    if (!request || !user || totalPrice <= 0) return;
    setPaying(paymentType);
    setError("");

    await initiateRazorpayPayment({
      request,
      userId: user.id,
      profile,
      paymentType,
      totalPaid,
      hasDeliverable,
      onSuccess: async () => {
        setToast("Payment verified successfully.");
        await load();
      },
      onError: (message) => setError(message),
      onSettled: () => setPaying(null),
    });
  };

  const uploadDeliverables = async (selectedFiles: File[]) => {
    if (!request || !user || !isAdmin || selectedFiles.length === 0) return;
    setUploading(true);
    setError("");
    try {
      for (const file of selectedFiles) {
        const path = `${request.id}/${crypto.randomUUID()}-${sanitizeStorageFileName(file.name)}`;
        const upload = await supabase.storage
          .from("completed-work")
          .upload(path, file, { upsert: false });
        if (upload.error) throw upload.error;
        const { error: metadataError } = await supabase.from("request_files").insert({
          request_id: request.id,
          uploaded_by: user.id,
          file_name: file.name,
          storage_path: path,
          storage_bucket: "completed-work",
          file_size: file.size,
          mime_type: file.type || "application/octet-stream",
          is_deliverable: true,
        });
        if (metadataError) {
          await supabase.storage.from("completed-work").remove([path]);
          throw metadataError;
        }
      }
      setToast("Completed work uploaded successfully.");
      await load();
    } catch (uploadError) {
      setError(
        uploadError instanceof Error ? uploadError.message : "Could not upload the completed work.",
      );
    } finally {
      setUploading(false);
    }
  };

  const downloadDeliverable = async (file: RequestFile) => {
    setError("");
    try {
      const result = await getDeliverableDownloadUrl({
        data: { fileId: file.id },
      });
      const anchor = document.createElement("a");
      anchor.href = result.url;
      anchor.download = result.fileName;
      anchor.target = "_blank";
      anchor.rel = "noreferrer";
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
    } catch (downloadError) {
      setError(
        downloadError instanceof Error ? downloadError.message : "Could not unlock this download.",
      );
    }
  };

  const downloadReferenceFile = async (file: RequestFile) => {
    setError("");
    try {
      const result = await getReferenceFileDownloadUrl({
        data: { fileId: file.id },
      });
      const anchor = document.createElement("a");
      anchor.href = result.url;
      anchor.download = result.fileName;
      anchor.target = "_blank";
      anchor.rel = "noreferrer";
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
    } catch (downloadError) {
      setError(
        downloadError instanceof Error ? downloadError.message : "Could not open this file.",
      );
    }
  };

  const removeDeliverable = async (file: RequestFile) => {
    if (!request || !user || !isAdmin) return;
    setError("");

    const { error: storageError } = await supabase.storage
      .from(file.storage_bucket || "completed-work")
      .remove([file.storage_path]);
    if (storageError) {
      setError(storageError.message);
      return;
    }

    const { error: deleteError } = await supabase.from("request_files").delete().eq("id", file.id);
    if (deleteError) {
      setError(deleteError.message);
      return;
    }

    await load();
  };

  const updateAdminStatus = async () => {
    if (!request || !user || !isAdmin) return;
    setSaving(true);
    setError("");
    const price = adminPrice.trim() ? Number(adminPrice) : null;
    if (adminPrice.trim() && (!Number.isFinite(price) || (price as number) < 0)) {
      setError("Enter a valid non-negative price.");
      setSaving(false);
      return;
    }

    const nextStatus = adminStatus;
    const updatePayload: Partial<Request> = {
      status: nextStatus,
      final_price: price,
      admin_notes: adminNote.trim() || request.admin_notes,
      updated_at: new Date().toISOString(),
    };
    const { error: updateError } = await supabase
      .from("requests")
      .update(updatePayload)
      .eq("id", request.id);
    if (updateError) {
      setError(updateError.message);
      setSaving(false);
      return;
    }
    if (nextStatus !== request.status || adminNote.trim()) {
      await supabase.from("status_history").insert({
        request_id: request.id,
        status: nextStatus,
        note: adminNote.trim() || null,
        changed_by: user.id,
      });
    }
    if (adminNote.trim())
      await supabase.from("request_messages").insert({
        request_id: request.id,
        sender_id: user.id,
        body: adminNote.trim(),
        is_from_admin: true,
      });
    setAdminNote("");
    setToast("Request updated.");
    await load();
    setSaving(false);
  };

  const cancelAsAdmin = async () => {
    if (!request || !user || !isAdmin || !adminNote.trim()) {
      setError("Add a cancellation reason before cancelling.");
      return;
    }
    setSaving(true);
    setError("");
    const { error: updateError } = await supabase
      .from("requests")
      .update({
        status: "cancelled",
        admin_notes: adminNote.trim(),
        cancellation_reason: adminNote.trim(),
        cancelled_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq("id", request.id);
    if (updateError) {
      setError(updateError.message);
      setSaving(false);
      return;
    }
    await supabase.from("status_history").insert({
      request_id: request.id,
      status: "cancelled",
      note: adminNote.trim(),
      changed_by: user.id,
    });
    await supabase.from("request_messages").insert({
      request_id: request.id,
      sender_id: user.id,
      body: `Request cancelled by admin: ${adminNote.trim()}`,
      is_from_admin: true,
    });
    setShowAdminCancel(false);
    setAdminNote("");
    setToast("Request cancelled.");
    await load();
    setSaving(false);
  };

  const sendMessage = async () => {
    if (!user || !message.trim()) return;
    setSendingMessage(true);
    const { error: messageError } = await supabase.from("request_messages").insert({
      request_id: requestId,
      sender_id: user.id,
      body: message.trim(),
      is_from_admin: isAdmin,
    });
    if (messageError) setError(messageError.message);
    else {
      setMessage("");
      await load();
    }
    setSendingMessage(false);
  };

  if (loading) {
    return (
      <AppShell>
        <section className="mx-auto max-w-5xl px-5 py-20 sm:px-8">
          <div className="animate-pulse space-y-6">
            <div className="h-5 w-28 rounded bg-muted" />
            <div className="h-14 w-2/3 rounded bg-muted" />
            <div className="h-40 rounded-3xl bg-muted" />
          </div>
        </section>
      </AppShell>
    );
  }

  if (!request) {
    return (
      <AppShell>
        <section className="mx-auto max-w-3xl px-5 py-24 text-center sm:px-8">
          <p className="eyebrow">Request unavailable</p>
          <h1 className="display-lg mt-6">We couldn't open this request.</h1>
          <p className="mx-auto mt-5 max-w-lg text-sm leading-7 text-muted-foreground">{error}</p>
          <div className="mt-8 flex items-center justify-center gap-3">
            <button
              onClick={() => void load()}
              className="rounded-full border border-hairline px-5 py-3 text-sm"
            >
              Retry
            </button>
            <Link
              to="/dashboard"
              className="inline-flex rounded-full bg-[var(--cm-deep)] px-5 py-3 text-sm text-white"
            >
              Back to workspace
            </Link>
          </div>
        </section>
      </AppShell>
    );
  }

  const currentIndex = STATUS_ORDER.indexOf(request.status);

  return (
    <AppShell>
      <section className="mx-auto max-w-6xl px-5 pb-28 pt-14 sm:px-8 sm:pt-20">
        <Link
          to="/dashboard"
          className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" /> Back to workspace
        </Link>

        <div className="mt-10 flex flex-col justify-between gap-7 lg:flex-row lg:items-end">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="outline">AXM-{request.id.slice(0, 6).toUpperCase()}</Badge>
              <span
                className={`rounded-full border px-3 py-1 text-[11px] uppercase tracking-[0.09em] ${STATUS_COLORS[request.status]}`}
              >
                {STATUS_LABELS[request.status]}
              </span>
            </div>
            <h1 className="display-lg mt-5 max-w-3xl">{request.title}</h1>
            <p className="mt-4 max-w-2xl text-[15px] leading-8 text-muted-foreground">
              {request.description}
            </p>
          </div>
          <div className="shrink-0 text-left lg:text-right">
            <p className="eyebrow">{service?.name ?? "Service"}</p>
            <p className="mt-3 text-xl font-medium">
              {request.final_price ? formatCurrency(request.final_price) : "Price pending"}
            </p>
            <p className="mt-1 text-xs text-ink-faint">Created {formatDate(request.created_at)}</p>
          </div>
        </div>

        <div className="mt-10 rounded-3xl border border-hairline bg-surface p-5 sm:p-7">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="eyebrow">Request progress</p>
              <p className="mt-2 text-sm text-muted-foreground">
                Every important step stays attached to this request.
              </p>
            </div>
            <Badge tone={request.status === "delivered" ? "solid" : "outline"}>
              {STATUS_LABELS[request.status]}
            </Badge>
          </div>
          <div className="relative mt-8 grid grid-cols-2 gap-5 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-10">
            <div className="pointer-events-none absolute left-4 right-4 top-4 hidden h-px bg-border md:block" />
            {STATUS_ORDER.map((status, index) => {
              const done = currentIndex >= index && currentIndex >= 0;
              const isCurrent = status === request.status;
              return (
                <div key={status} className="relative z-10">
                  <div
                    className={`grid h-8 w-8 place-items-center rounded-full border text-[10px] ${done ? "border-foreground bg-foreground text-background" : "border-border bg-background text-ink-faint"}`}
                  >
                    {done ? <Check className="h-3.5 w-3.5" /> : String(index + 1).padStart(2, "0")}
                  </div>
                  <p
                    className={`mt-3 text-[11px] leading-4 ${isCurrent ? "font-medium text-foreground" : "text-ink-faint"}`}
                  >
                    {STATUS_LABELS[status]}
                  </p>
                </div>
              );
            })}
          </div>
        </div>

        <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
          <div className="space-y-6">
            <Card className="p-6 sm:p-8">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <p className="eyebrow">Request brief</p>
                  <h2 className="display-md mt-4 text-2xl">The details behind the request</h2>
                </div>
                <FileText className="h-5 w-5 text-ink-faint" />
              </div>
              <div className="mt-8 grid gap-5 sm:grid-cols-2">
                <Detail label="Subject / topic" value={request.topic} />
                <Detail label="Technology" value={request.technology} />
                <Detail label="Deadline" value={formatDate(request.deadline)} />
                <Detail label="Priority" value={request.priority} />
                <Detail
                  label="Budget"
                  value={request.budget ? formatCurrency(request.budget) : "Not specified"}
                />
                <Detail
                  label="Final price"
                  value={
                    request.final_price ? formatCurrency(request.final_price) : "Pending review"
                  }
                />
                {request.features && <Detail label="Features" value={request.features} />}
                {request.pages && <Detail label="Pages / slides" value={request.pages} />}
                {request.page_count != null && (
                  <Detail label="Page count" value={`${request.page_count} pages`} />
                )}
                {request.copy_format && (
                  <Detail
                    label="Format"
                    value={request.copy_format === "hardcopy" ? "Hardcopy" : "Softcopy"}
                  />
                )}
                {request.formatting && <Detail label="Formatting" value={request.formatting} />}
                {request.college_requirements && (
                  <Detail label="College requirements" value={request.college_requirements} />
                )}
                {request.price_low !== null && request.price_high !== null && (
                  <Detail
                    label="Negotiated range"
                    value={`${formatCurrency(request.price_low)} – ${formatCurrency(request.price_high)}`}
                  />
                )}
                {request.cancellation_reason && (
                  <div className="sm:col-span-2 rounded-2xl border border-destructive/20 bg-destructive/5 p-4">
                    <p className="text-[10px] uppercase tracking-[0.12em] text-destructive">
                      Cancellation reason
                    </p>
                    <p className="mt-2 text-sm leading-6 text-foreground">
                      {request.cancellation_reason}
                    </p>
                  </div>
                )}
              </div>
            </Card>

            <ReferenceFilesCard
              files={files.filter((file) => !file.is_deliverable)}
              onDownload={downloadReferenceFile}
              isAdmin={isAdmin}
            />

            {!isAdmin &&
              request.final_price &&
              [
                "price_confirmed",
                "awaiting_advance",
                "in_progress",
                "review",
                "completed",
                "awaiting_final_payment",
              ].includes(request.status) && (
                <PaymentCard
                  request={request}
                  totalPaid={totalPaid}
                  outstanding={outstanding}
                  advanceAmount={advanceAmount}
                  paying={paying}
                  onPay={startPayment}
                />
              )}

            <DeliveryCard
              request={request}
              files={files.filter((file) => file.is_deliverable)}
              totalPaid={totalPaid}
              onDownload={downloadDeliverable}
              {...(isAdmin ? { onRemove: removeDeliverable } : {})}
              isAdmin={isAdmin}
            />

            {isAdmin && (
              <AdminUploadCard
                uploading={uploading}
                onFiles={(filesToUpload) => void uploadDeliverables(filesToUpload)}
              />
            )}

            <Card className="overflow-hidden">
              <div className="border-b border-hairline px-6 py-6 sm:px-8">
                <div className="flex items-center gap-3">
                  <MessageCircle className="h-4 w-4 text-ink-faint" />
                  <div>
                    <h2 className="display-md text-xl">Conversation</h2>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Keep decisions and clarifications attached to this request.
                    </p>
                  </div>
                </div>
              </div>
              <div className="max-h-[420px] space-y-4 overflow-y-auto p-6 sm:p-8">
                {messages.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No messages yet.</p>
                ) : (
                  messages.map((item) => (
                    <div
                      key={item.id}
                      className={`flex ${item.sender_id === user?.id ? "justify-end" : "justify-start"}`}
                    >
                      <div
                        className={`max-w-[85%] rounded-2xl px-4 py-3 ${item.sender_id === user?.id ? "bg-foreground text-background" : "bg-surface border border-hairline"}`}
                      >
                        <p className="whitespace-pre-wrap text-sm leading-6">{item.body}</p>
                        <p
                          className={`mt-2 text-[10px] ${item.sender_id === user?.id ? "text-background/50" : "text-ink-faint"}`}
                        >
                          {formatDateTime(item.created_at)}
                        </p>
                      </div>
                    </div>
                  ))
                )}
              </div>
              <div className="border-t border-hairline p-5 sm:p-6">
                <div className="flex gap-2">
                  <Textarea
                    value={message}
                    onChange={(event) => setMessage(event.target.value)}
                    placeholder="Write a clarification or update..."
                    className="min-h-24"
                  />
                  <button
                    type="button"
                    disabled={sendingMessage || !message.trim()}
                    onClick={() => void sendMessage()}
                    className="self-end rounded-full bg-foreground p-3 text-background disabled:opacity-40"
                    aria-label="Send message"
                  >
                    <Send className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </Card>

            <Card className="p-6 sm:p-8">
              <p className="eyebrow">Timeline</p>
              <div className="mt-7 space-y-5">
                {history.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    No status history has been recorded yet.
                  </p>
                ) : (
                  history.map((item) => (
                    <div key={item.id} className="flex gap-4">
                      <span className="mt-1 grid h-7 w-7 shrink-0 place-items-center rounded-full border border-hairline">
                        <Clock3 className="h-3.5 w-3.5" />
                      </span>
                      <div>
                        <p className="text-sm font-medium">{STATUS_LABELS[item.status]}</p>
                        <p className="mt-1 text-xs leading-5 text-muted-foreground">
                          {item.note || "Status updated."}
                        </p>
                        <p className="mt-1 text-[10px] text-ink-faint">
                          {formatDateTime(item.created_at)}
                        </p>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </Card>
          </div>

          <aside className="space-y-6">
            {isAdmin ? (
              <AdminActions
                request={request}
                adminPrice={adminPrice}
                setAdminPrice={setAdminPrice}
                adminStatus={adminStatus}
                setAdminStatus={setAdminStatus}
                adminNote={adminNote}
                setAdminNote={setAdminNote}
                showCancel={showAdminCancel}
                setShowCancel={setShowAdminCancel}
                onSave={() => void updateAdminStatus()}
                onCancel={() => void cancelAsAdmin()}
                saving={saving}
              />
            ) : (
              <StudentActions
                request={request}
                canEdit={canStudentEdit}
                canCancel={canStudentCancel}
                canNegotiate={canNegotiate}
                onEdit={initializeEdit}
                onConfirm={() => void confirmQuote()}
                confirming={saving}
                showCancel={showCancel}
                setShowCancel={setShowCancel}
                cancelReason={cancelReason}
                setCancelReason={setCancelReason}
                showNegotiation={showNegotiation}
                setShowNegotiation={setShowNegotiation}
                negotiationLow={negotiationLow}
                negotiationHigh={negotiationHigh}
                negotiationNote={negotiationNote}
                setNegotiationLow={setNegotiationLow}
                setNegotiationHigh={setNegotiationHigh}
                setNegotiationNote={setNegotiationNote}
                onCancel={() => void cancelAsStudent()}
                onNegotiate={() => void submitNegotiation()}
                saving={saving}
                showQuoteReject={showQuoteReject}
                setShowQuoteReject={setShowQuoteReject}
                quoteRejectReason={quoteRejectReason}
                setQuoteRejectReason={setQuoteRejectReason}
                onRejectQuote={() => void rejectQuote()}
              />
            )}
            {error && (
              <p className="rounded-2xl border border-destructive/30 bg-destructive/8 px-4 py-3 text-sm text-destructive">
                {error}
              </p>
            )}
          </aside>
        </div>
      </section>

      {showEdit && request && user && (
        <RequestEditDrawer
          request={request}
          userId={user.id}
          onClose={() => setShowEdit(false)}
          onSaved={() => {
            setShowEdit(false);
            setToast("Request updated. The Support Team will review the changes.");
            void load();
          }}
        />
      )}
      {toast && <Toast message={toast} onClose={() => setToast(null)} />}
    </AppShell>
  );
}

function StudentActions(props: {
  request: Request;
  canEdit: boolean;
  canCancel: boolean;
  canNegotiate: boolean;
  onEdit: () => void;
  onConfirm: () => void;
  confirming: boolean;
  showCancel: boolean;
  setShowCancel: (value: boolean) => void;
  cancelReason: string;
  setCancelReason: (value: string) => void;
  showNegotiation: boolean;
  setShowNegotiation: (value: boolean) => void;
  negotiationLow: string;
  negotiationHigh: string;
  negotiationNote: string;
  setNegotiationLow: (value: string) => void;
  setNegotiationHigh: (value: string) => void;
  setNegotiationNote: (value: string) => void;
  onCancel: () => void;
  onNegotiate: () => void;
  saving: boolean;
  showQuoteReject: boolean;
  setShowQuoteReject: (value: boolean) => void;
  quoteRejectReason: string;
  setQuoteRejectReason: (value: string) => void;
  onRejectQuote: () => void;
}) {
  const showQuoteActions =
    props.request.status === "price_confirmed" && !!props.request.final_price;
  return (
    <>
      <Card className="p-7">
        <p className="eyebrow">Your next step</p>
        <h2 className="display-md mt-5 text-2xl">Keep this request moving.</h2>
        <p className="mt-3 text-sm leading-7 text-muted-foreground">
          Only the actions available for this stage are shown.
        </p>

        {showQuoteActions && (
          <div className="mt-6 rounded-2xl border border-hairline bg-surface p-4">
            <div className="flex items-center gap-3">
              <CreditCard className="h-4 w-4" />
              <div>
                <p className="text-sm font-medium">Quote ready</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {formatCurrency(props.request.final_price)} total
                </p>
              </div>
            </div>
            <div className="mt-4 grid gap-2">
              <Button onClick={props.onConfirm} loading={props.confirming} className="w-full">
                Confirm quote <CheckCircle2 className="h-4 w-4" />
              </Button>
              <button
                onClick={() => props.setShowQuoteReject(!props.showQuoteReject)}
                className="flex w-full items-center justify-between rounded-2xl border border-destructive/20 px-4 py-3 text-sm text-destructive hover:bg-destructive/5"
              >
                Reject quote <XCircle className="h-4 w-4" />
              </button>
            </div>
            {props.showQuoteReject && (
              <div className="mt-4 space-y-3">
                <Textarea
                  value={props.quoteRejectReason}
                  onChange={(e) => props.setQuoteRejectReason(e.target.value)}
                  placeholder="Why should the quote be changed?"
                />
                <Button onClick={props.onRejectQuote} loading={props.saving} className="w-full">
                  Reject quote
                </Button>
              </div>
            )}
          </div>
        )}

        {props.canEdit && (
          <button
            onClick={props.onEdit}
            className="mt-4 flex w-full items-center justify-between rounded-2xl border border-hairline px-4 py-3 text-sm hover:bg-muted"
          >
            <span className="flex items-center gap-2">
              <Pencil className="h-4 w-4" /> Edit request
            </span>
            <ArrowRight className="h-4 w-4" />
          </button>
        )}

        {props.canNegotiate && (
          <button
            onClick={() => props.setShowNegotiation(!props.showNegotiation)}
            className="mt-3 flex w-full items-center justify-between rounded-2xl border border-hairline px-4 py-3 text-sm hover:bg-muted"
          >
            <span className="flex items-center gap-2">
              <CircleDollarSign className="h-4 w-4" /> Negotiate price
            </span>
            <ArrowRight className="h-4 w-4" />
          </button>
        )}

        {props.showNegotiation && (
          <div className="mt-4 space-y-4 rounded-2xl bg-surface p-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Field label="Minimum budget">
                <Input
                  type="number"
                  min="0"
                  value={props.negotiationLow}
                  onChange={(e) => props.setNegotiationLow(e.target.value)}
                  placeholder="₹"
                />
              </Field>
              <Field label="Maximum budget">
                <Input
                  type="number"
                  min="0"
                  value={props.negotiationHigh}
                  onChange={(e) => props.setNegotiationHigh(e.target.value)}
                  placeholder="₹"
                />
              </Field>
            </div>
            <Field label="Why this budget?">
              <Textarea
                value={props.negotiationNote}
                onChange={(e) => props.setNegotiationNote(e.target.value)}
                placeholder="Explain your budget, scope or constraints."
              />
            </Field>
            <Button onClick={props.onNegotiate} loading={props.saving} className="w-full">
              Send price request
            </Button>
          </div>
        )}

        {props.canCancel && (
          <button
            onClick={() => props.setShowCancel(!props.showCancel)}
            className="mt-3 flex w-full items-center justify-between rounded-2xl border border-destructive/20 px-4 py-3 text-sm text-destructive hover:bg-destructive/5"
          >
            <span className="flex items-center gap-2">
              <XCircle className="h-4 w-4" /> Cancel request
            </span>
            <ArrowRight className="h-4 w-4" />
          </button>
        )}
        {props.showCancel && (
          <div className="mt-4 space-y-4 rounded-2xl border border-destructive/15 bg-destructive/5 p-4">
            <Field label="Cancellation reason">
              <Textarea
                value={props.cancelReason}
                onChange={(e) => props.setCancelReason(e.target.value)}
                placeholder="Please explain why you need to cancel this request."
              />
            </Field>
            <Button onClick={props.onCancel} loading={props.saving} className="w-full">
              Confirm cancellation
            </Button>
          </div>
        )}
      </Card>

      <Card className="p-7">
        <div className="flex items-center gap-3">
          <ShieldCheck className="h-4 w-4" />
          <p className="eyebrow">What happens next</p>
        </div>
        <p className="mt-5 text-sm leading-7 text-muted-foreground">
          We keep pricing, payment and delivery status attached to the request so you always know
          the next action.
        </p>
      </Card>
    </>
  );
}

function PaymentCard({
  request,
  totalPaid,
  outstanding,
  advanceAmount,
  paying,
  onPay,
}: {
  request: Request;
  totalPaid: number;
  outstanding: number;
  advanceAmount: number;
  paying: "advance" | "final" | null;
  onPay: (type: "advance" | "final") => void;
}) {
  if (request.status === "delivered")
    return (
      <Card className="border-success/30 bg-success/5 p-6 sm:p-8">
        <div className="flex items-start gap-3">
          <CheckCircle2 className="mt-1 h-5 w-5 text-success" />
          <div>
            <p className="eyebrow">Paid & delivered</p>
            <h2 className="mt-3 text-2xl font-medium">Your work is unlocked.</h2>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              Final payment is complete. Your completed files are ready below.
            </p>
          </div>
        </div>
      </Card>
    );
  return (
    <Card className="p-6 sm:p-8">
      <div className="flex items-center justify-between gap-4">
        <div>
          <p className="eyebrow">Payment</p>
          <h2 className="mt-3 text-2xl font-medium">Keep your request moving.</h2>
        </div>
        <CreditCard className="h-5 w-5 text-ink-faint" />
      </div>
      <div className="mt-7 grid gap-3 sm:grid-cols-3">
        <Detail label="Total quoted" value={formatCurrency(request.final_price)} />
        <Detail label="Paid" value={formatCurrency(totalPaid)} />
        <Detail label="Remaining" value={formatCurrency(outstanding)} />
      </div>
      {outstanding > 0 && (
        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          <button
            disabled={paying !== null || advanceAmount <= 0}
            onClick={() => onPay("advance")}
            className="rounded-2xl border border-hairline p-4 text-left hover:bg-muted disabled:opacity-50"
          >
            <div className="flex items-center justify-between">
              <span className="font-medium">Pay advance</span>
              <ArrowRight className="h-4 w-4" />
            </div>
            <p className="mt-2 text-xl">{formatCurrency(advanceAmount)}</p>
            <p className="mt-1 text-xs text-muted-foreground">
              {request.advance_percent ?? 40}% of the quoted price.
            </p>
          </button>
          <button
            disabled={paying !== null}
            onClick={() => onPay("final")}
            className="rounded-2xl bg-foreground p-4 text-left text-background hover:opacity-90 disabled:opacity-50"
          >
            <div className="flex items-center justify-between">
              <span className="font-medium">Pay full / remaining</span>
              <ArrowRight className="h-4 w-4" />
            </div>
            <p className="mt-2 text-xl">{formatCurrency(outstanding)}</p>
            <p className="mt-1 text-xs text-background/60">Pay everything currently due.</p>
          </button>
        </div>
      )}
      {paying && (
        <p className="mt-4 text-xs text-muted-foreground">Opening secure payment checkout…</p>
      )}
    </Card>
  );
}

function ReferenceFilesCard({
  files,
  onDownload,
  isAdmin,
}: {
  files: RequestFile[];
  onDownload: (file: RequestFile) => void;
  isAdmin: boolean;
}) {
  // Nothing to show and nothing to explain — skip the card entirely rather
  // than showing an empty state on every request that never had files.
  if (files.length === 0) return null;
  return (
    <Card className="overflow-hidden">
      <div className="border-b border-hairline px-6 py-6 sm:px-8">
        <div className="flex items-center gap-3">
          <Paperclip className="h-4 w-4 text-ink-faint" />
          <div>
            <p className="eyebrow">Reference material</p>
            <h2 className="display-md mt-1 text-xl">
              {isAdmin ? "Files from the student" : "Your uploaded files"}
            </h2>
          </div>
        </div>
        <p className="mt-3 text-xs text-muted-foreground">
          {isAdmin
            ? "Attachments the student shared when submitting or editing this request."
            : "Files you shared with the Support Team for this request."}
        </p>
      </div>
      <div className="space-y-3 p-6 sm:p-8">
        {files.map((file) => (
          <div
            key={file.id}
            className="flex items-center gap-3 rounded-2xl border border-hairline bg-surface p-4"
          >
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-background">
              <Paperclip className="h-4 w-4 text-[var(--cm-gold)]" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">{file.file_name}</p>
              <p className="mt-1 text-xs text-muted-foreground">
                {file.file_size ? `${(file.file_size / (1024 * 1024)).toFixed(1)} MB` : "File"}
                {" · "}
                {formatDateTime(file.created_at)}
              </p>
            </div>
            <button
              onClick={() => onDownload(file)}
              className="inline-flex shrink-0 items-center gap-2 rounded-full border border-hairline px-3 py-2 text-xs"
            >
              <Download className="h-3.5 w-3.5" /> Open
            </button>
          </div>
        ))}
      </div>
    </Card>
  );
}

function DeliveryCard({
  request,
  files,
  totalPaid,
  onDownload,
  onRemove,
  isAdmin,
}: {
  request: Request;
  files: RequestFile[];
  totalPaid: number;
  onDownload: (file: RequestFile) => void;
  onRemove?: (file: RequestFile) => void;
  isAdmin: boolean;
}) {
  if (isAdmin && files.length === 0) return null;
  // Admins manage their own uploads directly — the "pay to unlock" gate is a
  // student-facing rule, not something that should block the team from
  // seeing or replacing what they just uploaded.
  const unlocked = isAdmin || (!!request.final_price && totalPaid >= Number(request.final_price));
  return (
    <Card className="overflow-hidden">
      <div className="border-b border-hairline px-6 py-6 sm:px-8">
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="eyebrow">Completed work</p>
            <h2 className="display-md mt-3 text-xl">Delivery files</h2>
          </div>
          {unlocked ? <Badge tone="solid">Unlocked</Badge> : <Badge tone="outline">Locked</Badge>}
        </div>
        <p className="mt-2 text-xs text-muted-foreground">
          {isAdmin
            ? "Students can't view or download these until the full quoted amount is paid."
            : "Files uploaded by the Support Team stay locked until the full quoted amount is paid."}
        </p>
      </div>
      <div className="space-y-3 p-6 sm:p-8">
        {files.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-hairline p-6 text-center">
            <FileArchive className="mx-auto h-5 w-5 text-ink-faint" />
            <p className="mt-3 text-sm font-medium">No completed files yet</p>
            <p className="mt-1 text-xs text-muted-foreground">
              The Support Team will upload your final deliverables here.
            </p>
          </div>
        ) : (
          files.map((file) => (
            <div
              key={file.id}
              className="flex items-center gap-3 rounded-2xl border border-hairline bg-surface p-4"
            >
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-background">
                <FileArchive className="h-4 w-4 text-[var(--cm-gold)]" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{file.file_name}</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {file.file_size ? `${(file.file_size / (1024 * 1024)).toFixed(1)} MB` : "File"}
                  {isAdmin ? ` · Uploaded ${formatDateTime(file.created_at)}` : ""}
                </p>
              </div>
              {unlocked && (
                <button
                  onClick={() => onDownload(file)}
                  className="inline-flex items-center gap-2 rounded-full border border-hairline px-3 py-2 text-xs"
                >
                  <Download className="h-3.5 w-3.5" /> Download
                </button>
              )}
              {!unlocked && (
                <span className="inline-flex items-center gap-1 rounded-full border border-hairline px-3 py-2 text-xs text-ink-faint">
                  <LockKeyhole className="h-3.5 w-3.5" /> Pay to unlock
                </span>
              )}
              {isAdmin && onRemove && (
                <button
                  onClick={() => onRemove(file)}
                  className="inline-flex items-center gap-2 rounded-full border border-destructive/20 px-3 py-2 text-xs text-destructive hover:bg-destructive/10"
                >
                  <X className="h-3.5 w-3.5" /> Remove
                </button>
              )}
            </div>
          ))
        )}
      </div>
    </Card>
  );
}

function AdminUploadCard({
  uploading,
  onFiles,
}: {
  uploading: boolean;
  onFiles: (files: File[]) => void;
}) {
  return (
    <Card className="p-7">
      <div className="flex items-start gap-3">
        <span className="grid h-10 w-10 place-items-center rounded-xl bg-[var(--cm-surface-elevated)] text-[var(--cm-gold)]">
          <Upload className="h-5 w-5" />
        </span>
        <div>
          <p className="eyebrow">Completed work</p>
          <h2 className="mt-3 text-2xl font-medium">Upload deliverables</h2>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            Add any file type or a ZIP of a complete folder. Students only receive access after full
            payment.
          </p>
        </div>
      </div>
      <label className="mt-6 flex cursor-pointer items-center justify-center rounded-2xl border border-dashed border-hairline px-5 py-8 text-center transition-colors hover:bg-muted">
        <div>
          <Upload className="mx-auto h-5 w-5 text-ink-faint" />
          <p className="mt-3 text-sm font-medium">
            {uploading ? "Uploading…" : "Choose completed files"}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Any extension · multiple files supported · ZIP works well for folders
          </p>
        </div>
        <input
          type="file"
          multiple
          disabled={uploading}
          className="hidden"
          onChange={(e) => {
            const selected = Array.from(e.target.files ?? []);
            if (selected.length) onFiles(selected);
            e.currentTarget.value = "";
          }}
        />
      </label>
    </Card>
  );
}

function AdminActions(props: {
  request: Request;
  adminPrice: string;
  setAdminPrice: (value: string) => void;
  adminStatus: RequestStatus;
  setAdminStatus: (value: RequestStatus) => void;
  adminNote: string;
  setAdminNote: (value: string) => void;
  showCancel: boolean;
  setShowCancel: (value: boolean) => void;
  onSave: () => void;
  onCancel: () => void;
  saving: boolean;
}) {
  return (
    <>
      <Card className="p-7">
        <p className="eyebrow">Admin controls</p>
        <h2 className="display-md mt-5 text-2xl">Manage this request</h2>
        <div className="mt-6 grid gap-2 sm:grid-cols-2">
          {props.request.status === "submitted" && (
            <button
              onClick={() => {
                props.setAdminStatus("under_review");
                window.setTimeout(props.onSave, 0);
              }}
              className="rounded-2xl border border-hairline px-4 py-3 text-left text-sm"
            >
              <span className="block font-medium">Accept request</span>
              <span className="mt-1 block text-xs text-muted-foreground">Move it into review.</span>
            </button>
          )}
          {props.request.status === "under_review" && props.adminPrice && (
            <button
              onClick={() => {
                props.setAdminStatus("price_confirmed");
                window.setTimeout(props.onSave, 0);
              }}
              className="rounded-2xl border border-hairline px-4 py-3 text-left text-sm"
            >
              <span className="block font-medium">Confirm price</span>
              <span className="mt-1 block text-xs text-muted-foreground">
                Send the quote to the student.
              </span>
            </button>
          )}
        </div>
        <div className="mt-6 space-y-5">
          <Field label="Request status">
            <Select
              value={props.adminStatus}
              onChange={(e) => props.setAdminStatus(e.target.value as RequestStatus)}
            >
              {ADMIN_NEXT_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {STATUS_LABELS[status]}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Final price">
            <Input
              type="number"
              min="0"
              value={props.adminPrice}
              onChange={(e) => props.setAdminPrice(e.target.value)}
              placeholder="Enter price"
            />
          </Field>
          <Field label="Admin note / customer update">
            <Textarea
              value={props.adminNote}
              onChange={(e) => props.setAdminNote(e.target.value)}
              placeholder="Explain a pricing decision, scope clarification or next step."
            />
          </Field>
          <Button onClick={props.onSave} loading={props.saving} className="w-full">
            Save changes <Check className="h-4 w-4" />
          </Button>
        </div>
      </Card>
      {props.request.status !== "cancelled" && props.request.status !== "delivered" && (
        <Card className="p-7">
          <p className="eyebrow text-destructive">Danger zone</p>
          <p className="mt-4 text-sm leading-7 text-muted-foreground">
            Cancel only when the reason is documented and the student has been informed.
          </p>
          <button
            onClick={() => props.setShowCancel(!props.showCancel)}
            className="mt-5 flex w-full items-center justify-between rounded-2xl border border-destructive/20 px-4 py-3 text-sm text-destructive"
          >
            Cancel request <XCircle className="h-4 w-4" />
          </button>
          {props.showCancel && (
            <div className="mt-4 rounded-2xl bg-destructive/5 p-4">
              <Textarea
                value={props.adminNote}
                onChange={(e) => props.setAdminNote(e.target.value)}
                placeholder="Required cancellation reason"
              />
              <Button onClick={props.onCancel} loading={props.saving} className="mt-3 w-full">
                Confirm admin cancellation
              </Button>
            </div>
          )}
        </Card>
      )}
      <Card className="bg-foreground p-7 text-background">
        <p className="eyebrow text-background/55">Admin workflow</p>
        <p className="mt-5 text-sm leading-7 text-background/65">
          Review → price → confirm → payment → work → upload → final payment → delivery.
        </p>
      </Card>
    </>
  );
}

function Detail({ label, value }: { label: string; value: string | null | undefined }) {
  return (
    <div className="rounded-2xl border border-hairline bg-surface p-4">
      <p className="text-[10px] uppercase tracking-[0.12em] text-ink-faint">{label}</p>
      <p className="mt-2 text-sm text-foreground">{value || "Not provided"}</p>
    </div>
  );
}
