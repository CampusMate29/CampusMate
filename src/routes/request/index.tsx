import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { ArrowRight, Check, FileText, Upload } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { Badge, Button, Card, Field, Input, Select, Textarea, Toast } from "@/components/ui";
import { supabase } from "@/integrations/supabase/client";
import {
  ACCEPTED_FILE_EXTENSIONS,
  MAX_FILE_SIZE,
  PRIORITY_FIXED_CHARGES,
  PRIORITY_TIMING_LABELS,
  formatCurrency,
} from "@/lib/constants";
import type { PriorityLevel, Service } from "@/lib/types";
import { useAuth } from "@/context/AuthContext";
import type { Request as StudentRequest } from "@/lib/types";
import { computePaymentAmounts, initiateRazorpayPayment } from "@/lib/payment-flow";
import { sanitizeStorageFileName } from "@/lib/storage-paths";

export const Route = createFileRoute("/request/")({
  validateSearch: (search: Record<string, unknown>): { service?: string } =>
    typeof search["service"] === "string" && search["service"]
      ? { service: search["service"] }
      : {},
  head: () => ({
    meta: [
      { title: "Start an Academic Request | CampusMate" },
      {
        name: "description",
        content:
          "Share your subject, requirements, reference files and deadline. The Support Team reviews your brief and confirms the plan.",
      },
      {
        property: "og:title",
        content: "Start an Academic Request | CampusMate",
      },
      { property: "og:type", content: "website" },
      { property: "og:image", content: "/campusmate-logo.png" },
      { name: "robots", content: "noindex, nofollow" },
      {
        property: "og:description",
        content: "Share your brief and let the Support Team confirm the plan and the price.",
      },
    ],
  }),
  component: RequestPage,
});

function RequestPage() {
  const { user, profile, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const { service } = Route.useSearch();

  const [services, setServices] = useState<Service[]>([]);
  const [priorityCharges, setPriorityCharges] =
    useState<Record<string, number>>(PRIORITY_FIXED_CHARGES);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [toast, setToast] = useState<string | null>(null);
  const [createdRequest, setCreatedRequest] = useState<StudentRequest | null>(null);
  const [payingType, setPayingType] = useState<"advance" | "final" | null>(null);
  const [form, setForm] = useState({
    service_id: service ?? "",
    title: "",
    description: "",
    topic: "",
    technology: "",
    deadline: "",
    priority: "standard",
    pageCount: "",
    copyFormat: "softcopy" as "softcopy" | "hardcopy",
    files: [] as File[],
  });

  useEffect(() => {
    if (!authLoading && !user) void navigate({ to: "/auth", search: { mode: "login" } });
  }, [authLoading, navigate, user]);

  const [servicesError, setServicesError] = useState(false);

  const loadCatalog = () => {
    setServicesError(false);

    void (async () => {
      try {
        const { data, error: fetchError } = await supabase
          .from("services")
          .select("*")
          .eq("is_active", true)
          .order("name");
        if (fetchError) throw fetchError;
        setServices((data as Service[] | null) ?? []);
      } catch {
        setServicesError(true);
      }
    })();

    void (async () => {
      try {
        const { data } = await supabase
          .from("priority_rules")
          .select("level, fixed_charge")
          .eq("is_active", true);
        if (!data) return;
        setPriorityCharges(
          Object.fromEntries(data.map((row) => [row.level, Number(row.fixed_charge)])),
        );
      } catch {
        // Non-critical — PRIORITY_FIXED_CHARGES defaults already cover this.
      }
    })();
  };

  useEffect(() => {
    loadCatalog();
  }, []);

  useEffect(() => {
    if (service) setForm((current) => ({ ...current, service_id: service }));
  }, [service]);

  const selectedService = useMemo(
    () => services.find((item) => item.id === form.service_id),
    [form.service_id, services],
  );

  const isPerPage = selectedService?.pricing_mode === "per_page";

  const pageCountNumber = Number(form.pageCount);
  const estimatedPrice = useMemo(() => {
    if (!isPerPage || !selectedService?.per_page_rate) return null;
    if (!Number.isFinite(pageCountNumber) || pageCountNumber <= 0) return null;
    const charge = priorityCharges[form.priority] ?? 0;
    return Math.round((pageCountNumber * selectedService.per_page_rate + charge) * 100) / 100;
  }, [isPerPage, selectedService, pageCountNumber, form.priority, priorityCharges]);

  const update = (key: string, value: string) =>
    setForm((current) => ({ ...current, [key]: value }));

  const handleFiles = (files: File[]) => {
    const valid = files.filter((file) => file.size <= MAX_FILE_SIZE);
    const oversized = files.filter((file) => file.size > MAX_FILE_SIZE);

    setForm((current) => ({ ...current, files: valid }));

    if (oversized.length > 0) {
      setError("One or more files were larger than 25MB and were not added.");
    } else {
      setError("");
    }
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!user || !form.service_id || !form.title || !form.description) {
      setError("Please choose a service and complete the required fields.");
      return;
    }

    if (profile?.is_blocked) {
      setError("Your account is currently restricted from submitting new requests.");
      return;
    }

    if (isPerPage && (!form.pageCount.trim() || pageCountNumber <= 0)) {
      setError("Enter the number of pages so we can calculate the price.");
      return;
    }

    setSaving(true);
    setError("");

    const { data, error: insertError } = await supabase
      .from("requests")
      .insert({
        user_id: user.id,
        service_id: form.service_id,
        title: form.title,
        description: form.description,
        topic: form.topic || null,
        technology: form.technology || null,
        deadline: form.deadline || null,
        priority: form.priority as PriorityLevel,
        page_count: isPerPage ? pageCountNumber : null,
        copy_format: isPerPage ? form.copyFormat : null,
      })
      .select()
      .maybeSingle();

    if (insertError || !data) {
      setError(insertError?.message ?? "Could not create your request.");
      setSaving(false);
      return;
    }

    const created = data as unknown as StudentRequest;

    for (const file of form.files) {
      const path = `${user.id}/${created.id}/${crypto.randomUUID()}-${sanitizeStorageFileName(file.name)}`;
      const upload = await supabase.storage.from("request-files").upload(path, file);

      if (!upload.error) {
        await supabase.from("request_files").insert({
          request_id: created.id,
          uploaded_by: user.id,
          file_name: file.name,
          storage_path: path,
          file_size: file.size,
          mime_type: file.type,
        });
      }
    }

    setSaving(false);

    if (created.final_price && created.final_price > 0) {
      // Predetermined price known immediately — go straight to payment
      // instead of parking the student on a dashboard first.
      setCreatedRequest(created);
    } else {
      setToast("Your request is on its way to the Support Team.");
      window.setTimeout(
        () => void navigate({ to: "/request/$requestId", params: { requestId: created.id } }),
        700,
      );
    }
  };

  const payForCreatedRequest = async (paymentType: "advance" | "final") => {
    if (!createdRequest || !user) return;
    setPayingType(paymentType);
    setError("");

    await initiateRazorpayPayment({
      request: createdRequest,
      userId: user.id,
      profile,
      paymentType,
      totalPaid: 0,
      hasDeliverable: false,
      onSuccess: () => {
        void navigate({ to: "/request/$requestId", params: { requestId: createdRequest.id } });
      },
      onError: (message) => setError(message),
      onSettled: () => setPayingType(null),
    });
  };

  return (
    <AppShell>
      <section className="mx-auto max-w-4xl px-5 pb-28 pt-14 sm:px-8 sm:pt-20">
        <button
          onClick={() => void navigate({ to: "/services" })}
          className="text-sm text-muted-foreground transition-colors hover:text-foreground"
        >
          ← Back to student help
        </button>

        {profile?.is_blocked ? (
          <div className="mt-10 max-w-2xl rounded-2xl border border-red-200 bg-red-50 p-8">
            <p className="eyebrow text-red-700">Account restricted</p>
            <h1 className="display-lg mt-6 text-red-900">
              Your account can&rsquo;t submit new requests right now.
            </h1>
            <p className="mt-5 text-[15px] leading-7 text-red-800">
              {profile.blocked_reason
                ? `Reason: ${profile.blocked_reason}`
                : "Contact the Support Team for details."}{" "}
              You can still view and manage requests you already have from your dashboard.
            </p>
            <Button
              variant="outline"
              className="mt-6"
              onClick={() => void navigate({ to: "/dashboard" })}
            >
              Back to dashboard
            </Button>
          </div>
        ) : createdRequest ? (
          <PayForRequestPanel
            request={createdRequest}
            payingType={payingType}
            error={error}
            onPay={payForCreatedRequest}
            onSkip={() =>
              void navigate({
                to: "/request/$requestId",
                params: { requestId: createdRequest.id },
              })
            }
          />
        ) : (
          <>
            <div className="mt-10 max-w-2xl">
              <p className="eyebrow">New request</p>
              <h1 className="display-lg mt-6">Tell us what you're building.</h1>
              <p className="mt-5 text-[15px] leading-8 text-muted-foreground">
                Give the Support Team enough context to understand your goal, requirements and
                timeline.
              </p>
            </div>

            <div className="mt-10 grid grid-cols-1 gap-2 sm:grid-cols-3 sm:gap-3">
              {[
                ["01", "Brief"],
                ["02", "Requirements"],
                ["03", "Submit"],
              ].map(([number, label], index) => (
                <div
                  key={number}
                  className="rounded-2xl border border-hairline bg-surface p-4 sm:p-5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] tracking-[0.15em] text-ink-faint">{number}</span>
                    {index === 0 && <Check className="h-3.5 w-3.5 text-foreground" />}
                  </div>
                  <p className="mt-5 text-sm font-medium">{label}</p>
                </div>
              ))}
            </div>

            <Card className="mt-7 overflow-hidden">
              {selectedService && (
                <div className="border-b border-hairline bg-surface px-6 py-5 sm:px-10">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <p className="eyebrow">Selected service</p>
                      <p className="mt-2 text-[15px] font-medium">{selectedService.name}</p>
                    </div>
                    <Badge tone="outline">
                      {isPerPage
                        ? `${formatCurrency(selectedService.per_page_rate ?? 0)} per page`
                        : selectedService.base_price > 0
                          ? `Starting from ${formatCurrency(selectedService.base_price)}`
                          : "Price on review"}
                    </Badge>
                  </div>
                </div>
              )}

              <form onSubmit={submit} className="space-y-7 p-6 sm:p-10">
                {servicesError && (
                  <div className="flex items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
                    <span>Couldn&rsquo;t load the service list.</span>
                    <button
                      type="button"
                      onClick={loadCatalog}
                      className="shrink-0 font-medium underline"
                    >
                      Retry
                    </button>
                  </div>
                )}
                <Field label="What can we help with?" hint="Required">
                  <Select
                    value={form.service_id}
                    onChange={(e) => update("service_id", e.target.value)}
                  >
                    <option value="">Select a service</option>
                    {services.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.name}
                        {item.pricing_mode === "per_page"
                          ? ` · ₹${item.per_page_rate ?? 0}/page`
                          : item.base_price > 0
                            ? ` · from ${formatCurrency(item.base_price)}`
                            : ""}
                      </option>
                    ))}
                  </Select>
                </Field>

                {isPerPage && (
                  <div className="grid gap-7 rounded-2xl border border-hairline bg-surface p-6 sm:grid-cols-2">
                    <Field label="Pages" hint="Required · ₹10 per page">
                      <Input
                        type="number"
                        min="1"
                        step="1"
                        inputMode="numeric"
                        value={form.pageCount}
                        onChange={(e) => update("pageCount", e.target.value)}
                        placeholder="e.g. 25"
                      />
                      <p className="mt-2 text-xs text-muted-foreground">
                        {estimatedPrice !== null
                          ? `${pageCountNumber} pages × ${formatCurrency(selectedService?.per_page_rate ?? 0)} = ${formatCurrency(estimatedPrice)}`
                          : `${formatCurrency(selectedService?.per_page_rate ?? 0)} per page`}
                      </p>
                    </Field>
                    <Field label="Format" hint="Required">
                      <div className="flex gap-3">
                        {(["softcopy", "hardcopy"] as const).map((option) => (
                          <label
                            key={option}
                            className={`flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl border px-4 py-3 text-sm capitalize transition-colors ${
                              form.copyFormat === option
                                ? "border-foreground bg-foreground text-background"
                                : "border-input bg-background text-foreground hover:bg-muted"
                            }`}
                          >
                            <input
                              type="radio"
                              name="copyFormat"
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

                <Field label="Request title" hint="Required">
                  <Input
                    required
                    value={form.title}
                    onChange={(e) => update("title", e.target.value)}
                    placeholder="e.g. Final year project on smart attendance"
                  />
                </Field>

                <Field label="What do you need?" hint="Required">
                  <Textarea
                    required
                    value={form.description}
                    onChange={(e) => update("description", e.target.value)}
                    placeholder="Describe your goal, current progress, expected outcome, required features and anything the Support Team should know."
                  />
                </Field>

                <div className="grid gap-7 sm:grid-cols-2">
                  <Field label="Subject or topic">
                    <Input
                      value={form.topic}
                      onChange={(e) => update("topic", e.target.value)}
                      placeholder="e.g. Data structures"
                    />
                  </Field>
                  <Field label="Technology">
                    <Input
                      value={form.technology}
                      onChange={(e) => update("technology", e.target.value)}
                      placeholder="e.g. Python, React, Java"
                    />
                  </Field>
                </div>

                <div className="grid gap-7 sm:grid-cols-2">
                  <Field label="Deadline">
                    <Input
                      type="date"
                      value={form.deadline}
                      onChange={(e) => update("deadline", e.target.value)}
                    />
                  </Field>
                  <Field label="Delivery priority">
                    <Select
                      value={form.priority}
                      onChange={(e) => update("priority", e.target.value)}
                    >
                      <option value="standard">
                        Standard · {PRIORITY_TIMING_LABELS.standard}
                        {priorityCharges["standard"]
                          ? ` · +${formatCurrency(priorityCharges["standard"])}`
                          : ""}
                      </option>
                      <option value="priority">
                        Priority · {PRIORITY_TIMING_LABELS.priority} · +
                        {formatCurrency(
                          priorityCharges["priority"] ?? PRIORITY_FIXED_CHARGES.priority,
                        )}
                      </option>
                      <option value="urgent">
                        Urgent · {PRIORITY_TIMING_LABELS.urgent} · +
                        {formatCurrency(priorityCharges["urgent"] ?? PRIORITY_FIXED_CHARGES.urgent)}
                      </option>
                    </Select>
                  </Field>
                </div>

                <Field label="Reference files" hint="Optional">
                  <label className="group flex cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-surface px-5 py-10 text-center transition-all hover:border-foreground hover:bg-muted">
                    <span className="grid h-11 w-11 place-items-center rounded-full border border-hairline bg-background transition-transform duration-300 group-hover:-translate-y-0.5">
                      <Upload className="h-4 w-4 text-foreground" />
                    </span>
                    <span className="mt-4 text-sm text-foreground">Choose files to share</span>
                    <span className="mt-1 text-xs text-ink-faint">
                      PDF, Word, PowerPoint, ZIP or images · up to 25MB each
                    </span>
                    <input
                      type="file"
                      multiple
                      accept={ACCEPTED_FILE_EXTENSIONS}
                      className="hidden"
                      onChange={(e) => handleFiles(Array.from(e.target.files ?? []))}
                    />
                  </label>

                  {form.files.length > 0 && (
                    <div className="mt-3 space-y-2">
                      {form.files.map((file) => (
                        <div
                          key={`${file.name}-${file.size}`}
                          className="flex items-center gap-3 rounded-2xl border border-hairline bg-surface px-4 py-3"
                        >
                          <FileText className="h-4 w-4 shrink-0 text-ink-faint" />
                          <span className="min-w-0 flex-1 truncate text-xs text-foreground">
                            {file.name}
                          </span>
                          <span className="text-[11px] text-ink-faint">
                            {(file.size / (1024 * 1024)).toFixed(1)} MB
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </Field>

                {error && (
                  <p className="rounded-2xl border border-destructive/30 bg-destructive/8 px-4 py-3 text-sm text-destructive">
                    {error}
                  </p>
                )}

                <div className="border-t border-hairline pt-7">
                  <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
                    <div className="flex items-start gap-3 text-xs leading-5 text-muted-foreground">
                      <span className="mt-0.5 h-1.5 w-1.5 shrink-0 rounded-full bg-foreground" />
                      <span>
                        Your brief will be reviewed by the Support Team before final pricing and
                        delivery expectations are confirmed.
                      </span>
                    </div>

                    <div className="flex shrink-0 flex-col-reverse gap-3 sm:flex-row">
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => void navigate({ to: "/services" })}
                      >
                        Cancel
                      </Button>
                      <Button type="submit" loading={saving}>
                        Submit request <ArrowRight className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </div>
              </form>
            </Card>
          </>
        )}
      </section>

      {toast && <Toast message={toast} onClose={() => setToast(null)} />}
    </AppShell>
  );
}

function PayForRequestPanel({
  request,
  payingType,
  error,
  onPay,
  onSkip,
}: {
  request: StudentRequest;
  payingType: "advance" | "final" | null;
  error: string;
  onPay: (type: "advance" | "final") => void;
  onSkip: () => void;
}) {
  const { totalPrice, advancePercent, advanceAmount } = computePaymentAmounts(request);
  const remaining = Math.max(Math.round((totalPrice - advanceAmount) * 100) / 100, 0);

  return (
    <div className="mt-10 max-w-2xl">
      <div className="flex items-center gap-2 text-emerald-700">
        <Check className="h-4 w-4" />
        <p className="text-sm font-medium">Request created</p>
      </div>
      <h1 className="display-lg mt-4">Your price is ready.</h1>
      <p className="mt-4 text-[15px] leading-7 text-muted-foreground">
        &ldquo;{request.title}&rdquo; is priced and ready to go. Choose how you&rsquo;d like to pay
        to get started right away.
      </p>

      <Card className="mt-8 overflow-hidden">
        <div className="grid grid-cols-2 gap-px overflow-hidden bg-border sm:grid-cols-4">
          <div className="bg-background p-5">
            <p className="eyebrow">Final price</p>
            <p className="display-md mt-3 text-xl">{formatCurrency(totalPrice)}</p>
          </div>
          <div className="bg-background p-5">
            <p className="eyebrow">Advance</p>
            <p className="display-md mt-3 text-xl">{advancePercent}%</p>
          </div>
          <div className="bg-background p-5">
            <p className="eyebrow">Advance amount</p>
            <p className="display-md mt-3 text-xl">{formatCurrency(advanceAmount)}</p>
          </div>
          <div className="bg-background p-5">
            <p className="eyebrow">Remaining</p>
            <p className="display-md mt-3 text-xl">{formatCurrency(remaining)}</p>
          </div>
        </div>
        <div className="space-y-3 p-6 sm:p-8">
          {error && (
            <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {error}
            </p>
          )}
          <Button
            onClick={() => onPay("advance")}
            loading={payingType === "advance"}
            disabled={payingType === "final"}
            className="w-full whitespace-normal text-center leading-5"
          >
            Pay advance — {formatCurrency(advanceAmount)}
          </Button>
          <Button
            variant="outline"
            onClick={() => onPay("final")}
            loading={payingType === "final"}
            disabled={payingType === "advance"}
            className="w-full whitespace-normal text-center leading-5"
          >
            Pay full amount — {formatCurrency(totalPrice)}
          </Button>
          <button
            type="button"
            onClick={onSkip}
            className="w-full pt-2 text-center text-xs text-muted-foreground hover:underline"
          >
            I&rsquo;ll pay later from the request page
          </button>
        </div>
      </Card>
    </div>
  );
}
