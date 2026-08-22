import { useEffect, useMemo, useState } from "react";
import { Banknote, CheckCircle2, Clock3, ShieldOff, Users, Wallet, XCircle } from "lucide-react";
import { Card } from "@/components/ui";
import { supabase } from "@/integrations/supabase/client";
import { formatCurrency } from "@/lib/constants";
import type { Payment, Profile, Request } from "@/lib/types";

/**
 * Deliberately simple: the counts and totals the brief asked for, nothing
 * beyond that. No charting library, no date-range picker — just the numbers
 * an admin needs at a glance.
 */
export function AdminAnalytics() {
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [requests, setRequests] = useState<Request[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);

  const load = async () => {
    setLoading(true);
    setLoadError(false);

    try {
      const [profileResult, requestResult, paymentResult] = await Promise.all([
        supabase.from("profiles").select("*"),
        supabase.from("requests").select("*"),
        supabase.from("payments").select("*").eq("status", "paid"),
      ]);

      const firstError = profileResult.error ?? requestResult.error ?? paymentResult.error;
      if (firstError) throw firstError;

      setProfiles((profileResult.data as Profile[] | null) ?? []);
      setRequests((requestResult.data as Request[] | null) ?? []);
      setPayments((paymentResult.data as Payment[] | null) ?? []);
    } catch {
      // A rejected promise here (network drop, timeout) previously left the
      // page stuck on its skeleton forever with no way to recover short of
      // a manual refresh.
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const stats = useMemo(() => {
    const students = profiles.filter((profile) => profile.role === "student");
    const blocked = students.filter((profile) => profile.is_blocked);
    const paidPayments = payments.filter((payment) => payment.status === "paid");

    const statusCount = (status: Request["status"]) =>
      requests.filter((request) => request.status === status).length;

    return {
      totalStudents: students.length,
      blockedStudents: blocked.length,
      activeStudents: students.length - blocked.length,
      totalRequests: requests.length,
      submitted: statusCount("submitted"),
      underReview: statusCount("under_review"),
      inProgress: statusCount("in_progress"),
      completed: statusCount("completed") + statusCount("delivered"),
      cancelled: statusCount("cancelled") + statusCount("rejected"),
      totalQuotedValue: requests.reduce((sum, request) => sum + (request.final_price ?? 0), 0),
      totalReceived: paidPayments.reduce((sum, payment) => sum + Number(payment.amount), 0),
      advanceCollected: paidPayments
        .filter((payment) => payment.type === "advance")
        .reduce((sum, payment) => sum + Number(payment.amount), 0),
      finalCollected: paidPayments
        .filter((payment) => payment.type === "final")
        .reduce((sum, payment) => sum + Number(payment.amount), 0),
    };
  }, [profiles, requests, payments]);

  if (loadError) {
    return (
      <Card className="p-8 text-center">
        <p className="text-sm text-destructive">
          Couldn&rsquo;t load analytics. Check your connection and try again.
        </p>
        <button
          type="button"
          onClick={() => void load()}
          className="mt-4 rounded-full border border-hairline px-4 py-2 text-sm"
        >
          Retry
        </button>
      </Card>
    );
  }

  if (loading) {
    return (
      <Card className="p-8">
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          {[0, 1, 2, 3, 4, 5, 6, 7].map((item) => (
            <div key={item} className="h-24 animate-pulse rounded-2xl bg-muted" />
          ))}
        </div>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <Card className="overflow-hidden">
        <div className="border-b border-hairline px-6 py-6 sm:px-8">
          <p className="eyebrow">People</p>
          <h2 className="display-md mt-2 text-xl">Students</h2>
        </div>
        <div className="grid grid-cols-1 gap-px overflow-hidden bg-border sm:grid-cols-3">
          <Tile label="Total students" value={String(stats.totalStudents)} icon={Users} />
          <Tile label="Active students" value={String(stats.activeStudents)} icon={CheckCircle2} />
          <Tile label="Blocked students" value={String(stats.blockedStudents)} icon={ShieldOff} />
        </div>
      </Card>

      <Card className="overflow-hidden">
        <div className="border-b border-hairline px-6 py-6 sm:px-8">
          <p className="eyebrow">Pipeline</p>
          <h2 className="display-md mt-2 text-xl">Requests</h2>
          <p className="mt-1 text-xs text-muted-foreground">{stats.totalRequests} total</p>
        </div>
        <div className="grid grid-cols-2 gap-px overflow-hidden bg-border sm:grid-cols-5">
          <Tile label="Submitted" value={String(stats.submitted)} icon={Clock3} />
          <Tile label="Under review" value={String(stats.underReview)} icon={Clock3} />
          <Tile label="In progress" value={String(stats.inProgress)} icon={Clock3} />
          <Tile label="Completed" value={String(stats.completed)} icon={CheckCircle2} />
          <Tile label="Cancelled" value={String(stats.cancelled)} icon={XCircle} />
        </div>
      </Card>

      <Card className="overflow-hidden">
        <div className="border-b border-hairline px-6 py-6 sm:px-8">
          <p className="eyebrow">Revenue</p>
          <h2 className="display-md mt-2 text-xl">Payments</h2>
        </div>
        <div className="grid grid-cols-1 gap-px overflow-hidden bg-border sm:grid-cols-4">
          <Tile
            label="Total quoted value"
            value={formatCurrency(stats.totalQuotedValue)}
            icon={Banknote}
          />
          <Tile
            label="Total payments received"
            value={formatCurrency(stats.totalReceived)}
            icon={Wallet}
          />
          <Tile
            label="Advance collected"
            value={formatCurrency(stats.advanceCollected)}
            icon={Wallet}
          />
          <Tile
            label="Final payments collected"
            value={formatCurrency(stats.finalCollected)}
            icon={Wallet}
          />
        </div>
      </Card>
    </div>
  );
}

function Tile({
  label,
  value,
  icon: Icon,
}: {
  label: string;
  value: string;
  icon: React.ElementType;
}) {
  return (
    <div className="bg-background p-6">
      <div className="flex items-center justify-between gap-3">
        <p className="eyebrow">{label}</p>
        <Icon className="h-4 w-4 shrink-0 text-ink-faint" />
      </div>
      <p className="display-md mt-5 text-2xl">{value}</p>
    </div>
  );
}
