import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  AlertCircle,
  AlertTriangle,
  CalendarDays,
  Check,
  Clock3,
  LayoutDashboard,
  MessageCircle,
  Upload,
  Users,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { Badge, Button, Card, EmptyState, Skeleton, Toast } from "@/components/ui";
import { AdminCatalog } from "@/components/AdminCatalog";
import { AdminAnalytics } from "@/components/AdminAnalytics";
import { AdminReviewDrawer } from "@/components/AdminReviewDrawer";
import { AdminUsers } from "@/components/AdminUsers";
import { RequestEditDrawer } from "@/components/RequestEditDrawer";
import { supabase } from "@/integrations/supabase/client";
import { formatCurrency, formatDate, STATUS_COLORS, STATUS_LABELS } from "@/lib/constants";
import type { Request, RequestStatus } from "@/lib/types";
import { useAuth } from "@/context/AuthContext";
import { useRealtimeRefresh } from "@/lib/useRealtimeRefresh";
import { initiateRazorpayPayment } from "@/lib/payment-flow";

export const Route = createFileRoute("/dashboard")({
  head: () => ({
    meta: [
      { title: "My Workspace | CampusMate" },
      {
        name: "description",
        content:
          "Track requests, pricing, deadlines and progress in one student or admin workspace.",
      },
    ],
  }),
  component: DashboardPage,
});

const studentTabs: {
  key: string;
  label: string;
  statuses?: RequestStatus[];
}[] = [
  { key: "all", label: "All" },
  {
    key: "active",
    label: "Active",
    statuses: [
      "submitted",
      "under_review",
      "price_confirmed",
      "awaiting_advance",
      "in_progress",
      "review",
      "awaiting_final_payment",
    ],
  },
  {
    key: "action",
    label: "Needs action",
    statuses: ["price_confirmed", "awaiting_advance", "review", "awaiting_final_payment"],
  },
  {
    key: "completed",
    label: "Completed",
    statuses: ["completed", "delivered"],
  },
  { key: "cancelled", label: "Cancelled", statuses: ["cancelled", "rejected"] },
];

const adminTabs: { key: string; label: string; statuses?: RequestStatus[] }[] = [
  { key: "all", label: "All" },
  { key: "new", label: "New", statuses: ["submitted"] },
  { key: "review", label: "Under review", statuses: ["under_review"] },
  {
    key: "active",
    label: "Active",
    statuses: [
      "price_confirmed",
      "awaiting_advance",
      "in_progress",
      "review",
      "awaiting_final_payment",
    ],
  },
  {
    key: "completed",
    label: "Completed",
    statuses: ["completed", "delivered"],
  },
  {
    key: "cancelled",
    label: "Cancelled",
    statuses: ["cancelled", "rejected"],
  },
];

function DashboardPage() {
  const { user, profile, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const [requests, setRequests] = useState<Request[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState("all");
  const [adminSection, setAdminSection] = useState<"requests" | "catalog" | "users" | "analytics">(
    "requests",
  );
  const [selectedRequest, setSelectedRequest] = useState<Request | null>(null);
  const [quickActionId, setQuickActionId] = useState<string | null>(null);
  const [payingId, setPayingId] = useState<string | null>(null);
  const [quickToast, setQuickToast] = useState<string | null>(null);
  const [loadError, setLoadError] = useState(false);

  const isAdmin = profile?.role === "admin";

  const reloadRequests = () => {
    if (!user) return;
    setLoadError(false);
    void (async () => {
      try {
        const query = supabase
          .from("requests")
          .select("*")
          .order("created_at", { ascending: false });
        const { data, error } = await (isAdmin ? query : query.eq("user_id", user.id));
        if (error) throw error;
        setRequests((data as Request[] | null) ?? []);
      } catch {
        setLoadError(true);
      }
    })();
  };

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      void navigate({ to: "/auth", search: { mode: "login" } });
      return;
    }

    setLoading(true);
    setLoadError(false);

    void (async () => {
      try {
        const query = supabase
          .from("requests")
          .select("*")
          .order("created_at", { ascending: false });
        const { data, error } = await (isAdmin ? query : query.eq("user_id", user.id));
        if (error) throw error;
        setRequests((data as Request[] | null) ?? []);
      } catch {
        setLoadError(true);
      } finally {
        setLoading(false);
      }
    })();
  }, [authLoading, isAdmin, navigate, user]);

  // Admin sees every request change live; a student only sees their own.
  useRealtimeRefresh(["requests", "payments"], reloadRequests, {
    enabled: !!user,
    ...(isAdmin ? {} : { filter: `user_id=eq.${user?.id ?? ""}` }),
  });

  const tabs = isAdmin ? adminTabs : studentTabs;
  const selectedTab = tabs.find((tab) => tab.key === activeTab) ?? tabs[0]!;

  const filteredRequests = useMemo(() => {
    if (!selectedTab.statuses) return requests;
    return requests.filter((request) => selectedTab.statuses?.includes(request.status));
  }, [requests, selectedTab]);

  const active = requests.filter(
    (request) => !["completed", "delivered", "cancelled", "rejected"].includes(request.status),
  );
  const completed = requests.filter((request) => request.status === "completed");
  const pending = requests.filter((request) =>
    ["submitted", "under_review"].includes(request.status),
  );
  const urgent = requests.filter(
    (request) =>
      request.priority === "urgent" &&
      !["completed", "delivered", "cancelled", "rejected"].includes(request.status),
  );
  const revenue = requests.reduce((sum, request) => sum + (request.final_price ?? 0), 0);

  const quickConfirm = async (request: Request) => {
    if (!user || request.status !== "price_confirmed") return;
    setQuickActionId(request.id);
    const { error } = await supabase.rpc("confirm_request_quote", {
      p_request_id: request.id,
    });
    if (error) {
      // This used to fail silently, leaving the row stuck on "price
      // confirmed" with no explanation — same feedback pattern as the
      // quick-pay actions below so the student knows what happened.
      setQuickToast(error.message || "Couldn't confirm the quote. Please try again.");
    } else {
      setRequests((current) =>
        current.map((item) =>
          item.id === request.id ? { ...item, status: "awaiting_advance" } : item,
        ),
      );
    }
    setQuickActionId(null);
  };

  // Pay the advance directly from the dashboard row so a student doesn't
  // have to open the full request just to unblock it. Mirrors the same
  // "create order, open Razorpay, verify server-side" flow used on the
  // request-creation and request-detail pages (src/lib/payment-flow.ts) so
  // all three entry points stay in sync. A request only reaches
  // "awaiting_advance" before any payment has landed on it, so totalPaid is
  // always 0 here and hasDeliverable is always false at this stage.
  const quickPayAdvance = async (request: Request) => {
    if (!user || request.status !== "awaiting_advance") return;
    setPayingId(request.id);
    await initiateRazorpayPayment({
      request,
      userId: user.id,
      profile,
      paymentType: "advance",
      totalPaid: 0,
      hasDeliverable: false,
      onSuccess: async () => {
        setQuickToast("Advance payment verified.");
        reloadRequests();
      },
      onError: (message) => setQuickToast(message),
      onSettled: () => setPayingId(null),
    });
  };

  // Pay the remaining/full amount directly from the dashboard row, same
  // motivation as quickPayAdvance above. Unlike the advance case, a request
  // reaches "awaiting_final_payment" after some (possibly zero) amount has
  // already been paid and a deliverable may or may not exist yet, so those
  // two numbers can't be assumed — they're looked up just before paying.
  // This still goes through the one shared initiateRazorpayPayment flow;
  // in live mode the server independently recomputes the authoritative
  // amount from the payments table anyway (see createRazorpayOrder), so
  // this lookup only needs to be accurate enough for the "nothing left to
  // pay" guard.
  const quickPayFinal = async (request: Request) => {
    if (!user || request.status !== "awaiting_final_payment") return;
    setPayingId(request.id);

    let totalPaid = 0;
    let hasDeliverable = false;
    try {
      const [paymentResult, fileResult] = await Promise.all([
        supabase.from("payments").select("amount,status").eq("request_id", request.id),
        supabase
          .from("request_files")
          .select("id")
          .eq("request_id", request.id)
          .eq("is_deliverable", true)
          .limit(1),
      ]);
      totalPaid = (paymentResult.data ?? [])
        .filter((payment) => payment.status === "paid")
        .reduce((sum, payment) => sum + Number(payment.amount), 0);
      hasDeliverable = (fileResult.data?.length ?? 0) > 0;
    } catch {
      setQuickToast("Could not load payment details. Open the request to pay instead.");
      setPayingId(null);
      return;
    }

    await initiateRazorpayPayment({
      request,
      userId: user.id,
      profile,
      paymentType: "final",
      totalPaid,
      hasDeliverable,
      onSuccess: async () => {
        setQuickToast("Payment verified.");
        reloadRequests();
      },
      onError: (message) => setQuickToast(message),
      onSettled: () => setPayingId(null),
    });
  };

  const nextDeadline = useMemo(() => {
    const future = active
      .filter((request) => request.deadline)
      .sort(
        (a, b) =>
          new Date(a.deadline as string).getTime() - new Date(b.deadline as string).getTime(),
      );
    return future[0] ?? null;
  }, [active]);

  return (
    <AppShell>
      <section className="mx-auto max-w-6xl px-5 pb-28 pt-14 sm:px-8 sm:pt-20">
        {profile?.full_name && (
          <p className="display-md mb-6 text-2xl sm:hidden">{profile.full_name}</p>
        )}
        <div className="flex flex-col justify-between gap-8 lg:flex-row lg:items-end">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-3">
              <p className="eyebrow">
                {isAdmin
                  ? "Operations"
                  : `Good to see you, ${profile?.full_name?.split(" ")[0] ?? "there"}`}
              </p>
            </div>
            <h1 className="display-lg mt-6">{isAdmin ? "Admin workspace" : "Your workspace"}</h1>
            <p className="mt-5 max-w-xl text-[15px] leading-8 text-muted-foreground">
              {isAdmin
                ? "Review requests, manage pricing and keep every student request moving."
                : "Keep requests, deadlines, pricing and conversations together from brief to delivery."}
            </p>
          </div>

          {!isAdmin && (
            <Link to="/request" search={{ service: "" }} className="shrink-0">
              <Button size="lg">
                New request <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
          )}
        </div>

        <div className="mt-12 grid gap-px overflow-hidden rounded-3xl border border-hairline bg-border sm:grid-cols-2 lg:grid-cols-4">
          <Stat
            label={isAdmin ? "Active requests" : "Active requests"}
            value={String(active.length)}
            icon={LayoutDashboard}
          />
          <Stat
            label={isAdmin ? "Pending review" : "Completed"}
            value={String(isAdmin ? pending.length : completed.length)}
            icon={isAdmin ? Clock3 : Check}
          />
          <Stat
            label={isAdmin ? "Confirmed value" : "Confirmed value"}
            value={formatCurrency(revenue)}
            icon={isAdmin ? Users : MessageCircle}
          />
          <Stat
            label={isAdmin ? "Urgent" : "Needs action"}
            value={String(
              isAdmin
                ? urgent.length
                : requests.filter((r) =>
                    [
                      "price_confirmed",
                      "awaiting_advance",
                      "review",
                      "awaiting_final_payment",
                    ].includes(r.status),
                  ).length,
            )}
            icon={AlertCircle}
          />
        </div>

        {isAdmin && (
          <div className="mt-8 flex flex-wrap items-center gap-2 border-b border-hairline pb-4">
            <button
              onClick={() => setAdminSection("requests")}
              className={`rounded-full px-4 py-2.5 text-[13px] transition-all ${adminSection === "requests" ? "bg-foreground text-background" : "border border-hairline text-muted-foreground hover:bg-muted"}`}
            >
              Requests
            </button>
            <button
              onClick={() => setAdminSection("catalog")}
              className={`rounded-full px-4 py-2.5 text-[13px] transition-all ${adminSection === "catalog" ? "bg-foreground text-background" : "border border-hairline text-muted-foreground hover:bg-muted"}`}
            >
              Services & Resources
            </button>
            <button
              onClick={() => setAdminSection("users")}
              className={`rounded-full px-4 py-2.5 text-[13px] transition-all ${adminSection === "users" ? "bg-foreground text-background" : "border border-hairline text-muted-foreground hover:bg-muted"}`}
            >
              Users
            </button>
            <button
              onClick={() => setAdminSection("analytics")}
              className={`rounded-full px-4 py-2.5 text-[13px] transition-all ${adminSection === "analytics" ? "bg-foreground text-background" : "border border-hairline text-muted-foreground hover:bg-muted"}`}
            >
              Analytics
            </button>
          </div>
        )}

        {(!isAdmin || adminSection === "requests") && (
          <div
            className={`${isAdmin ? "mt-4" : "mt-8"} flex flex-wrap items-center gap-2 border-b border-hairline pb-4`}
          >
            {tabs.map((tab) => {
              const count = tab.statuses
                ? requests.filter((request) => tab.statuses?.includes(request.status)).length
                : requests.length;
              return (
                <button
                  key={tab.key}
                  onClick={() => setActiveTab(tab.key)}
                  className={`rounded-full border px-4 py-2.5 text-[13px] transition-all ${
                    activeTab === tab.key
                      ? "border-foreground bg-foreground text-background"
                      : "border-hairline bg-background text-foreground hover:bg-muted"
                  }`}
                >
                  {tab.label}{" "}
                  <span className={activeTab === tab.key ? "text-background/60" : "text-ink-faint"}>
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {isAdmin && adminSection === "catalog" ? (
          <div className="mt-6">
            <AdminCatalog />
          </div>
        ) : isAdmin && adminSection === "users" ? (
          <div className="mt-6">
            <AdminUsers />
          </div>
        ) : isAdmin && adminSection === "analytics" ? (
          <div className="mt-6">
            <AdminAnalytics />
          </div>
        ) : (
          <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
            <Card className="overflow-hidden">
              <div className="flex items-center justify-between gap-4 border-b border-hairline px-6 py-6 sm:px-8">
                <div>
                  <h2 className="display-md text-xl">
                    {isAdmin ? "Request queue" : "Your requests"}
                  </h2>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Select a request to view its full timeline and actions.
                  </p>
                </div>
                <Badge>{filteredRequests.length} shown</Badge>
              </div>

              {loadError ? (
                <EmptyState
                  icon={AlertTriangle}
                  title="Couldn't load your requests"
                  description="Something went wrong reaching your workspace. Check your connection and try again."
                  action={
                    <Button variant="outline" onClick={reloadRequests}>
                      Retry
                    </Button>
                  }
                />
              ) : loading ? (
                <div className="space-y-4 p-8">
                  <Skeleton className="h-16 w-full" />
                  <Skeleton className="h-16 w-full" />
                  <Skeleton className="h-16 w-full" />
                </div>
              ) : filteredRequests.length === 0 ? (
                <EmptyState
                  icon={isAdmin ? LayoutDashboard : Upload}
                  title={isAdmin ? "Nothing in this queue" : "Your workspace is ready"}
                  description={
                    isAdmin
                      ? "Requests will appear here as students submit them."
                      : "Start by telling the Support Team what you're working on."
                  }
                  action={
                    !isAdmin ? (
                      <Link to="/request" search={{ service: "" }}>
                        <Button>Create your first request</Button>
                      </Link>
                    ) : undefined
                  }
                />
              ) : (
                <ul className="divide-y divide-border">
                  {filteredRequests.map((request) => (
                    <li key={request.id}>
                      {isAdmin ? (
                        <button
                          type="button"
                          onClick={() => setSelectedRequest(request)}
                          className="group grid w-full items-center gap-3 px-6 py-6 text-left transition-colors hover:bg-muted/60 sm:grid-cols-[1fr_172px_120px_36px] sm:gap-4 sm:px-8"
                        >
                          <div className="flex min-w-0 items-start gap-4">
                            <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-foreground" />
                            <div className="min-w-0">
                              <p className="truncate text-[15px] text-foreground">
                                {request.title}
                              </p>
                              <p className="mt-1 text-xs text-ink-faint">
                                AXM-{request.id.slice(0, 6).toUpperCase()} ·{" "}
                                {formatDate(request.created_at)}
                              </p>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 sm:contents">
                            <span
                              className={`inline-flex shrink-0 items-center whitespace-nowrap rounded-full border px-3 py-1 text-[11px] uppercase tracking-[0.09em] sm:justify-self-start ${STATUS_COLORS[request.status]}`}
                            >
                              {STATUS_LABELS[request.status]}
                            </span>
                            <span className="text-sm text-foreground sm:justify-self-end sm:text-right">
                              {request.final_price
                                ? formatCurrency(request.final_price)
                                : "Price pending"}
                            </span>
                            <ArrowRight className="ml-auto h-4 w-4 shrink-0 text-ink-faint transition-transform group-hover:translate-x-1 group-hover:text-foreground sm:ml-0 sm:justify-self-end" />
                          </div>
                        </button>
                      ) : (
                        <div className="grid w-full items-center gap-3 px-6 py-6 transition-colors hover:bg-muted/60 sm:grid-cols-[1fr_172px_120px_auto] sm:gap-4 sm:px-8">
                          <button
                            type="button"
                            onClick={() => setSelectedRequest(request)}
                            className="group flex min-w-0 items-start gap-4 text-left"
                          >
                            <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-foreground" />
                            <div className="min-w-0">
                              <p className="truncate text-[15px] text-foreground">
                                {request.title}
                              </p>
                              <p className="mt-1 text-xs text-ink-faint">
                                AXM-{request.id.slice(0, 6).toUpperCase()} ·{" "}
                                {formatDate(request.created_at)}
                              </p>
                            </div>
                          </button>

                          <div className="flex flex-wrap items-center gap-2 sm:contents">
                            <span
                              className={`inline-flex shrink-0 items-center whitespace-nowrap rounded-full border px-3 py-1 text-[11px] uppercase tracking-[0.09em] sm:justify-self-start ${STATUS_COLORS[request.status]}`}
                            >
                              {STATUS_LABELS[request.status]}
                            </span>
                            <span className="text-sm text-foreground sm:justify-self-end sm:text-right">
                              {request.final_price
                                ? formatCurrency(request.final_price)
                                : "Price pending"}
                            </span>
                          </div>

                          <div className="flex flex-wrap items-center justify-start gap-2 sm:justify-self-end">
                            {request.status === "price_confirmed" && (
                              <button
                                type="button"
                                disabled={quickActionId === request.id}
                                onClick={(event) => {
                                  event.preventDefault();
                                  void quickConfirm(request);
                                }}
                                className="shrink-0 whitespace-nowrap rounded-full bg-foreground px-3 py-2 text-xs text-background disabled:opacity-50"
                              >
                                {quickActionId === request.id ? "Confirming…" : "Confirm"}
                              </button>
                            )}
                            {request.status === "awaiting_advance" && (
                              <button
                                type="button"
                                disabled={payingId === request.id}
                                onClick={(event) => {
                                  event.preventDefault();
                                  void quickPayAdvance(request);
                                }}
                                className="shrink-0 whitespace-nowrap rounded-full bg-foreground px-3 py-2 text-xs text-background disabled:opacity-50"
                              >
                                {payingId === request.id ? "Processing…" : "Pay advance"}
                              </button>
                            )}
                            {request.status === "awaiting_final_payment" && (
                              <button
                                type="button"
                                disabled={payingId === request.id}
                                onClick={(event) => {
                                  event.preventDefault();
                                  void quickPayFinal(request);
                                }}
                                className="shrink-0 whitespace-nowrap rounded-full bg-foreground px-3 py-2 text-xs text-background disabled:opacity-50"
                              >
                                {payingId === request.id ? "Processing…" : "Pay full amount"}
                              </button>
                            )}
                            {![
                              "in_progress",
                              "review",
                              "completed",
                              "awaiting_final_payment",
                              "delivered",
                              "cancelled",
                              "rejected",
                            ].includes(request.status) && (
                              <Link
                                to="/request/$requestId"
                                params={{ requestId: request.id }}
                                className="shrink-0 whitespace-nowrap rounded-full border border-destructive/20 px-3 py-2 text-xs text-destructive"
                              >
                                Cancel
                              </Link>
                            )}
                            <button
                              type="button"
                              onClick={() => setSelectedRequest(request)}
                              aria-label={`Open ${request.title}`}
                              className="shrink-0 rounded-full border border-hairline p-2"
                            >
                              <ArrowRight className="h-4 w-4 text-ink-faint" />
                            </button>
                          </div>
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </Card>

            <aside className="space-y-6">
              <Card className="p-7">
                <div className="flex items-center justify-between gap-3">
                  <p className="eyebrow">{isAdmin ? "Urgent queue" : "Next deadline"}</p>
                  {isAdmin ? (
                    <AlertCircle className="h-4 w-4 text-ink-faint" />
                  ) : (
                    <CalendarDays className="h-4 w-4 text-ink-faint" />
                  )}
                </div>
                <p className="display-md mt-7 text-2xl">
                  {isAdmin
                    ? `${urgent.length} request${urgent.length === 1 ? "" : "s"}`
                    : nextDeadline
                      ? formatDate(nextDeadline.deadline)
                      : "No deadline set"}
                </p>
                <p className="mt-3 text-sm leading-6 text-muted-foreground">
                  {isAdmin
                    ? "Prioritise these requests before they slip behind the student's expected timeline."
                    : nextDeadline
                      ? nextDeadline.title
                      : "Add a deadline to a request when timing matters."}
                </p>
              </Card>

              <Card className="bg-foreground p-7 text-background">
                <p className="eyebrow text-background/55">
                  {isAdmin ? "Operations" : "Need help?"}
                </p>
                <h2 className="display-md mt-6 text-2xl">
                  {isAdmin ? "Keep every request moving." : "Keep the Support Team in the loop."}
                </h2>
                <p className="mt-4 text-sm leading-7 text-background/60">
                  {isAdmin
                    ? "Open any request to adjust pricing, change status, review negotiations and add operational notes."
                    : "Open a request to review its status, negotiate pricing or ask for a change."}
                </p>
                {!isAdmin && (
                  <Link to="/request" search={{ service: "" }} className="mt-7 inline-block">
                    <button className="inline-flex items-center gap-2 rounded-full border border-background/60 px-4 py-2.5 text-sm transition-colors hover:bg-background hover:text-foreground">
                      Start a request <ArrowRight className="h-4 w-4" />
                    </button>
                  </Link>
                )}
              </Card>
            </aside>
          </div>
        )}
      </section>

      {quickToast && <Toast message={quickToast} onClose={() => setQuickToast(null)} />}

      {isAdmin && selectedRequest && (
        <AdminReviewDrawer
          request={selectedRequest}
          onClose={() => setSelectedRequest(null)}
          onChanged={reloadRequests}
        />
      )}
      {!isAdmin && selectedRequest && user && (
        <RequestEditDrawer
          request={selectedRequest}
          userId={user.id}
          onClose={() => setSelectedRequest(null)}
          onSaved={() => {
            setSelectedRequest(null);
            reloadRequests();
          }}
        />
      )}
    </AppShell>
  );
}

function Stat({
  label,
  value,
  icon: Icon,
}: {
  label: string;
  value: string;
  icon: React.ElementType;
}) {
  return (
    <div className="bg-background p-6 sm:p-7">
      <div className="flex items-center justify-between gap-3">
        <p className="eyebrow">{label}</p>
        <Icon className="h-4 w-4 shrink-0 text-ink-faint" />
      </div>
      <p className="display-md mt-7 text-3xl">{value}</p>
    </div>
  );
}
