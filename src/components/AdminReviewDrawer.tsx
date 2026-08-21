import { useEffect, useState } from "react";
import { ArrowUpRight, Clock3, Mail, Save, UserRound, X, XCircle } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { Badge, Button, Field, Input, Select, Textarea } from "@/components/ui";
import { supabase } from "@/integrations/supabase/client";
import { formatCurrency, formatDate, STATUS_LABELS } from "@/lib/constants";
import type { Profile, Request, RequestStatus, Service } from "@/lib/types";
import { useAuth } from "@/context/AuthContext";

const STATUSES: RequestStatus[] = [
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

export function AdminReviewDrawer({
  request,
  onClose,
  onChanged,
}: {
  request: Request | null;
  onClose: () => void;
  onChanged: () => void;
}) {
  const { user } = useAuth();
  const [service, setService] = useState<Service | null>(null);
  const [student, setStudent] = useState<Profile | null>(null);
  const [status, setStatus] = useState<RequestStatus>("under_review");
  const [price, setPrice] = useState("");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [showCancel, setShowCancel] = useState(false);
  const [metaError, setMetaError] = useState(false);

  const loadMeta = () => {
    if (!request) return;
    setMetaError(false);

    void Promise.all([
      supabase.from("services").select("*").eq("id", request.service_id).maybeSingle(),
      supabase.from("profiles").select("*").eq("id", request.user_id).maybeSingle(),
    ])
      .then(([serviceResult, profileResult]) => {
        if (serviceResult.error || profileResult.error)
          throw serviceResult.error ?? profileResult.error;
        setService((serviceResult.data as Service | null) ?? null);
        setStudent((profileResult.data as Profile | null) ?? null);
      })
      .catch(() => {
        // Non-blocking: the drawer already shows graceful fallback text
        // ("Service", "Student") without this, but the admin should still
        // be able to see something went wrong and retry rather than
        // silently seeing placeholder text forever.
        setMetaError(true);
      });
  };

  useEffect(() => {
    if (!request) return;

    setStatus(request.status);
    setPrice(request.final_price?.toString() ?? request.budget?.toString() ?? "");
    setNote("");
    setError("");
    setShowCancel(false);
    loadMeta();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [request]);

  if (!request) return null;

  const save = async () => {
    if (!user) return;

    const numericPrice = price.trim() ? Number(price) : null;
    if (price.trim() && (!Number.isFinite(numericPrice) || (numericPrice ?? -1) < 0)) {
      setError("Enter a valid non-negative price.");
      return;
    }

    setSaving(true);
    setError("");

    const { error: updateError } = await supabase
      .from("requests")
      .update({
        status,
        final_price: numericPrice,
        admin_notes: note.trim() || request.admin_notes,
        updated_at: new Date().toISOString(),
      })
      .eq("id", request.id);

    if (updateError) {
      setError(updateError.message);
      setSaving(false);
      return;
    }

    if (status !== request.status || note.trim()) {
      await supabase.from("status_history").insert({
        request_id: request.id,
        status,
        note: note.trim() || null,
        changed_by: user.id,
      });
    }

    if (note.trim()) {
      await supabase.from("request_messages").insert({
        request_id: request.id,
        sender_id: user.id,
        body: note.trim(),
        is_from_admin: true,
      });
    }

    setSaving(false);
    onChanged();
    onClose();
  };

  const cancel = async () => {
    if (!user || !note.trim()) {
      setError("Add a cancellation reason before cancelling the request.");
      return;
    }

    setSaving(true);
    setError("");

    const { error: updateError } = await supabase
      .from("requests")
      .update({
        status: "cancelled",
        admin_notes: note.trim(),
        cancellation_reason: note.trim(),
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
      note: note.trim(),
      changed_by: user.id,
    });

    await supabase.from("request_messages").insert({
      request_id: request.id,
      sender_id: user.id,
      body: `Request cancelled by admin: ${note.trim()}`,
      is_from_admin: true,
    });

    setSaving(false);
    onChanged();
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[100] flex justify-end bg-black/20 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="Review request"
    >
      <button
        type="button"
        aria-label="Close request review"
        className="absolute inset-0 cursor-default"
        onClick={onClose}
      />

      <aside className="relative z-10 flex h-full w-full max-w-[520px] flex-col overflow-hidden border-l border-[var(--cm-border)] bg-[var(--cm-bg-elevated)] shadow-[-25px_0_70px_rgba(45,33,20,0.16)]">
        <div className="flex items-center justify-between border-b border-[var(--cm-border)] px-6 py-5 sm:px-7">
          <div className="min-w-0">
            <p className="eyebrow">Request review</p>
            <h2 className="mt-2 truncate text-xl font-medium text-[var(--cm-text)]">
              {request.title}
            </h2>
            <p className="mt-1 text-xs text-[var(--cm-text-faint)]">
              AXM-{request.id.slice(0, 6).toUpperCase()}
            </p>
          </div>
          <button
            onClick={onClose}
            className="rounded-full border border-[var(--cm-border)] bg-[var(--cm-bg-elevated)]/70 p-2 transition-colors hover:bg-[var(--cm-bg-elevated)]"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-6 sm:px-7">
          {metaError && (
            <p className="mb-4 flex items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              <span>Couldn&rsquo;t load student/service details.</span>
              <button type="button" onClick={loadMeta} className="shrink-0 font-medium underline">
                Retry
              </button>
            </p>
          )}
          <div className="rounded-2xl border border-[var(--cm-border)] bg-[var(--cm-bg-elevated)]/70 p-4">
            <div className="flex items-start gap-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[var(--cm-surface-elevated)] text-[var(--cm-gold)]">
                <UserRound className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <p className="text-[10px] uppercase tracking-[0.14em] text-[var(--cm-text-faint)]">
                  Student
                </p>
                <p className="mt-1 font-medium text-[var(--cm-text)]">
                  {student?.full_name ?? "Student"}
                </p>
                <p className="mt-1 flex items-center gap-1 text-xs text-[var(--cm-text-muted)]">
                  <Mail className="h-3 w-3" />
                  {student?.email ?? "Email unavailable"}
                </p>
                {student?.phone && (
                  <p className="mt-1 text-xs text-[var(--cm-text-muted)]">{student.phone}</p>
                )}
              </div>
              <span className="ml-auto rounded-full border border-[var(--cm-border)] px-2.5 py-1 text-[10px] uppercase tracking-[0.1em] text-[var(--cm-text-muted)]">
                {student?.role ?? "student"}
              </span>
            </div>
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <div className="rounded-2xl border border-[var(--cm-border)] bg-[var(--cm-bg-elevated)]/55 p-4">
              <p className="text-[10px] uppercase tracking-[0.12em] text-[var(--cm-text-faint)]">
                Service
              </p>
              <p className="mt-2 text-sm font-medium">{service?.name ?? "Service"}</p>
              <p className="mt-1 text-xs text-[var(--cm-text-muted)]">
                {service?.pricing_mode === "per_page"
                  ? `${formatCurrency(service.per_page_rate ?? 0)}/page`
                  : service?.base_price
                    ? `Base ${formatCurrency(service.base_price)}`
                    : "Custom pricing"}
              </p>
            </div>
            <div className="rounded-2xl border border-[var(--cm-border)] bg-[var(--cm-bg-elevated)]/55 p-4">
              <p className="text-[10px] uppercase tracking-[0.12em] text-[var(--cm-text-faint)]">
                Deadline
              </p>
              <p className="mt-2 text-sm font-medium">{formatDate(request.deadline)}</p>
              <p className="mt-1 text-xs text-[var(--cm-text-muted)]">
                {request.priority} priority
              </p>
            </div>
            {request.page_count != null && (
              <div className="rounded-2xl border border-[var(--cm-border)] bg-[var(--cm-bg-elevated)]/55 p-4">
                <p className="text-[10px] uppercase tracking-[0.12em] text-[var(--cm-text-faint)]">
                  Page count
                </p>
                <p className="mt-2 text-sm font-medium">{request.page_count} pages</p>
                {service?.per_page_rate != null && (
                  <p className="mt-1 text-xs text-[var(--cm-text-muted)]">
                    {request.page_count} × {formatCurrency(service.per_page_rate)} ={" "}
                    {formatCurrency(request.page_count * service.per_page_rate)}
                  </p>
                )}
              </div>
            )}
            {request.copy_format && (
              <div className="rounded-2xl border border-[var(--cm-border)] bg-[var(--cm-bg-elevated)]/55 p-4">
                <p className="text-[10px] uppercase tracking-[0.12em] text-[var(--cm-text-faint)]">
                  Format
                </p>
                <p className="mt-2 text-sm font-medium capitalize">{request.copy_format}</p>
              </div>
            )}
          </div>

          <Link
            to="/request/$requestId"
            params={{ requestId: request.id }}
            className="mb-5 flex items-center justify-between rounded-2xl border border-[var(--cm-border)] bg-[var(--cm-surface-elevated)]/40 px-4 py-3 text-sm transition-colors hover:bg-[var(--cm-surface-elevated)]"
          >
            <span>Open full request workspace</span>
            <ArrowUpRight className="h-4 w-4" />
          </Link>

          <div className="mt-5 rounded-2xl border border-[var(--cm-border)] bg-[var(--cm-bg-elevated)]/70 p-5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="eyebrow">Request brief</p>
                <p className="mt-2 text-sm leading-6 text-[var(--cm-text-secondary)]">
                  {request.description}
                </p>
              </div>
              <Clock3 className="h-4 w-4 shrink-0 text-[var(--cm-text-faint)]" />
            </div>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <Info label="Topic" value={request.topic} />
              <Info label="Technology" value={request.technology} />
              <Info
                label="Budget"
                value={request.budget ? formatCurrency(request.budget) : "Not specified"}
              />
              <Info
                label="Negotiation"
                value={
                  request.is_negotiation
                    ? `${formatCurrency(request.price_low ?? 0)} – ${formatCurrency(request.price_high ?? 0)}`
                    : "None"
                }
              />
            </div>
          </div>

          <div className="mt-5 space-y-5 rounded-2xl border border-[var(--cm-border)] bg-[var(--cm-bg-elevated)]/70 p-5">
            <div>
              <p className="eyebrow">Admin controls</p>
              <p className="mt-2 text-sm text-[var(--cm-text-muted)]">
                Review the brief, set the price and move the request through its workflow.
              </p>
            </div>

            <Field label="Request status">
              <Select value={status} onChange={(e) => setStatus(e.target.value as RequestStatus)}>
                {STATUSES.map((item) => (
                  <option key={item} value={item}>
                    {STATUS_LABELS[item]}
                  </option>
                ))}
              </Select>
            </Field>

            <Field label="Final price">
              <Input
                type="number"
                min="0"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                placeholder="Enter final price"
              />
              {service?.pricing_mode === "per_page" && request.page_count != null && (
                <p className="mt-2 text-xs text-[var(--cm-text-muted)]">
                  Auto-calculated from {request.page_count} pages ×{" "}
                  {formatCurrency(service.per_page_rate ?? 0)}. Overriding here replaces that
                  amount.
                </p>
              )}
            </Field>

            <Field label={showCancel ? "Cancellation reason" : "Internal note / student update"}>
              <Textarea
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder={
                  showCancel
                    ? "Explain why this request is being cancelled."
                    : "Pricing decision, clarification or next step..."
                }
              />
            </Field>

            {error && (
              <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                {error}
              </p>
            )}

            {!showCancel ? (
              <Button onClick={() => void save()} loading={saving} className="w-full">
                Save request <Save className="h-4 w-4" />
              </Button>
            ) : (
              <Button onClick={() => void cancel()} loading={saving} className="w-full">
                Confirm cancellation <XCircle className="h-4 w-4" />
              </Button>
            )}

            {request.status !== "completed" && request.status !== "cancelled" && (
              <button
                type="button"
                onClick={() => setShowCancel((value) => !value)}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-red-200 px-4 py-3 text-sm text-red-700 transition-colors hover:bg-red-50"
              >
                {showCancel ? "Keep request open" : "Cancel request"}
                <XCircle className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>

        <div className="border-t border-[var(--cm-border)] bg-[var(--cm-surface)] px-6 py-4 sm:px-7">
          <Link
            to="/request/$requestId"
            params={{ requestId: request.id }}
            className="inline-flex items-center gap-2 text-sm font-medium text-[var(--cm-text-secondary)] hover:underline"
          >
            Open full request timeline <ArrowUpRight className="h-4 w-4" />
          </Link>
        </div>
      </aside>
    </div>
  );
}

function Info({ label, value }: { label: string; value: string | null | undefined }) {
  return (
    <div className="rounded-xl border border-[var(--cm-border)] bg-[var(--cm-bg-elevated)] p-3">
      <p className="text-[9px] uppercase tracking-[0.12em] text-[var(--cm-text-faint)]">{label}</p>
      <p className="mt-1 text-xs text-[var(--cm-text-secondary)]">{value || "Not provided"}</p>
    </div>
  );
}
