import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowUpRight, LockKeyhole, X } from "lucide-react";
import { Button, Field, Input, Select, Textarea } from "@/components/ui";
import { supabase } from "@/integrations/supabase/client";
import {
  formatCurrency,
  isRequestEditable,
  PRIORITY_FIXED_CHARGES,
  PRIORITY_TIMING_LABELS,
  STATUS_LABELS,
} from "@/lib/constants";
import type { PriorityLevel, Request, Service } from "@/lib/types";

type EditForm = {
  serviceId: string;
  title: string;
  description: string;
  topic: string;
  technology: string;
  features: string;
  pages: string;
  formatting: string;
  collegeRequirements: string;
  deadline: string;
  priority: PriorityLevel;
  pageCount: string;
  copyFormat: "softcopy" | "hardcopy";
};

const formFromRequest = (request: Request): EditForm => ({
  serviceId: request.service_id,
  title: request.title,
  description: request.description,
  topic: request.topic ?? "",
  technology: request.technology ?? "",
  features: request.features ?? "",
  pages: request.pages ?? "",
  formatting: request.formatting ?? "",
  collegeRequirements: request.college_requirements ?? "",
  deadline: request.deadline ?? "",
  priority: request.priority,
  pageCount: request.page_count != null ? String(request.page_count) : "",
  copyFormat: request.copy_format ?? "softcopy",
});

/**
 * Shared "edit an existing request" drawer for students. Used from the
 * dashboard (opens in place, no page navigation — same pattern as the admin
 * review drawer) and from the full request-detail page. One implementation,
 * two entry points, so the edit fields and lock rules never drift apart.
 */
export function RequestEditDrawer({
  request,
  userId,
  onClose,
  onSaved,
}: {
  request: Request;
  userId: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [services, setServices] = useState<Service[]>([]);
  const [form, setForm] = useState<EditForm>(() => formFromRequest(request));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const editable = isRequestEditable(request.status);

  useEffect(() => {
    setForm(formFromRequest(request));
    setError("");
  }, [request]);

  useEffect(() => {
    void supabase
      .from("services")
      .select("*")
      .eq("is_active", true)
      .order("sort_order")
      .then(({ data }) => setServices((data as Service[] | null) ?? []));
  }, []);

  const update = (key: keyof EditForm, value: string) => setForm({ ...form, [key]: value });

  const selectedService = services.find((item) => item.id === form.serviceId);
  const isPerPage = selectedService?.pricing_mode === "per_page";
  const pageCountNumber = Number(form.pageCount);
  const priorityCharge = PRIORITY_FIXED_CHARGES[form.priority] ?? 0;
  const estimatedPrice =
    isPerPage &&
    selectedService?.per_page_rate &&
    Number.isFinite(pageCountNumber) &&
    pageCountNumber > 0
      ? Math.round((pageCountNumber * selectedService.per_page_rate + priorityCharge) * 100) / 100
      : null;

  const save = async () => {
    if (!form.title.trim() || !form.description.trim() || !form.serviceId) {
      setError("Service, title and description are required.");
      return;
    }
    if (isPerPage && (!form.pageCount.trim() || pageCountNumber <= 0)) {
      setError("Enter the number of pages so we can calculate the price.");
      return;
    }
    setSaving(true);
    setError("");

    const pageCount = isPerPage ? pageCountNumber : null;
    const copyFormat = isPerPage ? form.copyFormat : null;

    const { error: rpcError } = await supabase.rpc("update_student_request", {
      p_request_id: request.id,
      p_service_id: form.serviceId,
      p_title: form.title,
      p_description: form.description,
      p_topic: form.topic,
      p_technology: form.technology,
      p_features: form.features,
      p_pages: form.pages,
      p_formatting: form.formatting,
      p_college_requirements: form.collegeRequirements,
      p_deadline: form.deadline || null,
      p_priority: form.priority,
      p_page_count: pageCount,
      p_copy_format: copyFormat,
    });

    if (rpcError) {
      setError(rpcError.message);
      setSaving(false);
      return;
    }

    setSaving(false);
    onSaved();
  };

  return (
    <div
      className="fixed inset-0 z-[110] flex justify-end bg-black/20 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="Edit request"
    >
      <button
        type="button"
        className="absolute inset-0 cursor-default"
        aria-label="Close editor"
        onClick={onClose}
      />
      <aside className="relative z-10 flex h-full w-full max-w-[520px] flex-col border-l border-[var(--cm-border)] bg-[var(--cm-bg-elevated)] shadow-[-25px_0_70px_rgba(45,33,20,0.16)]">
        <div className="flex items-center justify-between border-b border-[var(--cm-border)] px-6 py-5">
          <div className="min-w-0">
            <p className="eyebrow">Edit request</p>
            <h2 className="mt-2 truncate text-xl font-medium">{request.title}</h2>
            <p className="mt-1 text-xs text-ink-faint">
              AXM-{request.id.slice(0, 6).toUpperCase()} · {STATUS_LABELS[request.status]}
            </p>
          </div>
          <button
            onClick={onClose}
            className="shrink-0 rounded-full border border-hairline p-2"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-6">
          {!editable ? (
            <div className="flex flex-col items-start gap-4 rounded-2xl border border-[var(--cm-border)] bg-[var(--cm-surface)] p-6">
              <span className="grid h-11 w-11 place-items-center rounded-full bg-[var(--cm-surface-elevated)] text-[var(--cm-gold)]">
                <LockKeyhole className="h-5 w-5" />
              </span>
              <div>
                <p className="text-sm font-medium text-[var(--cm-text)]">
                  Some details can no longer be changed after work begins.
                </p>
                <p className="mt-2 text-sm leading-6 text-[var(--cm-text-muted)]">
                  This request is at the &ldquo;{STATUS_LABELS[request.status]}&rdquo; stage, so the
                  brief is locked. Open the full request to message the Support Team if something
                  needs to change.
                </p>
              </div>
            </div>
          ) : (
            <div className="space-y-5">
              <p className="rounded-2xl border border-[var(--cm-border)] bg-[var(--cm-surface)] px-4 py-3 text-xs leading-5 text-[var(--cm-text-muted)]">
                Some details can no longer be changed after work begins. Editing a priced request
                sends it back for review.
              </p>
              <Field label="Service">
                <Select
                  value={form.serviceId}
                  onChange={(e) => update("serviceId", e.target.value)}
                >
                  {services.map((service) => (
                    <option key={service.id} value={service.id}>
                      {service.name}
                    </option>
                  ))}
                </Select>
              </Field>
              {isPerPage && (
                <div className="grid gap-4 rounded-2xl border border-[var(--cm-border)] bg-[var(--cm-surface)] p-4 sm:grid-cols-2">
                  <Field label="Pages">
                    <Input
                      type="number"
                      min="1"
                      step="1"
                      value={form.pageCount}
                      onChange={(e) => update("pageCount", e.target.value)}
                    />
                    <p className="mt-2 text-xs text-[var(--cm-text-muted)]">
                      {estimatedPrice !== null
                        ? `= ${formatCurrency(estimatedPrice)} total${priorityCharge > 0 ? ` (incl. ${formatCurrency(priorityCharge)} ${form.priority} charge)` : ""}`
                        : `₹${selectedService?.per_page_rate ?? 0} per page`}
                    </p>
                  </Field>
                  <Field label="Format">
                    <div className="flex gap-2">
                      {(["softcopy", "hardcopy"] as const).map((option) => (
                        <label
                          key={option}
                          className={`flex flex-1 cursor-pointer items-center justify-center rounded-lg border px-3 py-2 text-xs capitalize transition-colors ${
                            form.copyFormat === option
                              ? "border-[var(--cm-gold)] bg-[var(--cm-gold)] text-white"
                              : "border-[var(--cm-border)] bg-[var(--cm-bg-elevated)]"
                          }`}
                        >
                          <input
                            type="radio"
                            name="edit-copy-format"
                            value={option}
                            checked={form.copyFormat === option}
                            onChange={() => update("copyFormat", option)}
                            className="sr-only"
                          />
                          {option}
                        </label>
                      ))}
                    </div>
                  </Field>
                </div>
              )}
              <Field label="Request title">
                <Input value={form.title} onChange={(e) => update("title", e.target.value)} />
              </Field>
              <Field label="What do you need?">
                <Textarea
                  value={form.description}
                  onChange={(e) => update("description", e.target.value)}
                />
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Subject / topic">
                  <Input value={form.topic} onChange={(e) => update("topic", e.target.value)} />
                </Field>
                <Field label="Technology">
                  <Input
                    value={form.technology}
                    onChange={(e) => update("technology", e.target.value)}
                  />
                </Field>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Features">
                  <Input
                    value={form.features}
                    onChange={(e) => update("features", e.target.value)}
                  />
                </Field>
                <Field label="Pages / slides">
                  <Input value={form.pages} onChange={(e) => update("pages", e.target.value)} />
                </Field>
              </div>
              <Field label="Formatting">
                <Input
                  value={form.formatting}
                  onChange={(e) => update("formatting", e.target.value)}
                />
              </Field>
              <Field label="College requirements">
                <Textarea
                  value={form.collegeRequirements}
                  onChange={(e) => update("collegeRequirements", e.target.value)}
                />
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Deadline">
                  <Input
                    type="date"
                    value={form.deadline}
                    onChange={(e) => update("deadline", e.target.value)}
                  />
                </Field>
                <Field label="Priority">
                  <Select
                    value={form.priority}
                    onChange={(e) => update("priority", e.target.value as PriorityLevel)}
                  >
                    <option value="standard">Standard · {PRIORITY_TIMING_LABELS.standard}</option>
                    <option value="priority">Priority · {PRIORITY_TIMING_LABELS.priority}</option>
                    <option value="urgent">Urgent · {PRIORITY_TIMING_LABELS.urgent}</option>
                  </Select>
                </Field>
              </div>
              {error && (
                <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                  {error}
                </p>
              )}
            </div>
          )}
        </div>

        <div className="border-t border-hairline p-5 sm:p-6">
          {editable && (
            <div className="mb-3 flex gap-3">
              <Button variant="outline" onClick={onClose} className="flex-1">
                Close
              </Button>
              <Button onClick={() => void save()} loading={saving} className="flex-1">
                Save changes
              </Button>
            </div>
          )}
          <Link
            to="/request/$requestId"
            params={{ requestId: request.id }}
            className="inline-flex items-center gap-2 text-sm font-medium text-[var(--cm-text-secondary)] hover:underline"
          >
            Open full request <ArrowUpRight className="h-4 w-4" />
          </Link>
        </div>
      </aside>
    </div>
  );
}
