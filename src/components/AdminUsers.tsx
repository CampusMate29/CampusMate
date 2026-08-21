import { useEffect, useState } from "react";
import { Ban, Edit3, Mail, Phone, ShieldCheck, UserRound, X } from "lucide-react";
import { Badge, Button, Card, Field, Input, Select, Textarea } from "@/components/ui";
import { supabase } from "@/integrations/supabase/client";
import type { Profile, UserRole } from "@/lib/types";

export function AdminUsers() {
  const [users, setUsers] = useState<Profile[]>([]);
  const [selected, setSelected] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);

  const load = async () => {
    setLoading(true);
    setLoadError(false);
    try {
      const { data, error: fetchError } = await supabase
        .from("profiles")
        .select("*")
        .order("created_at", { ascending: false });
      if (fetchError) throw fetchError;
      setUsers((data as Profile[] | null) ?? []);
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

  return (
    <Card className="overflow-hidden">
      <div className="flex items-center justify-between border-b border-hairline px-6 py-6 sm:px-8">
        <div>
          <p className="eyebrow">People</p>
          <h2 className="display-md mt-2 text-xl">Student accounts</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Open a person to review or edit their profile.
          </p>
        </div>
        <Badge>{users.length} users</Badge>
      </div>
      {loadError ? (
        <div className="p-8 text-center">
          <p className="text-sm text-red-700">
            Couldn&rsquo;t load student accounts. Check your connection and try again.
          </p>
          <button
            type="button"
            onClick={() => void load()}
            className="mt-4 rounded-full border border-hairline px-4 py-2 text-sm"
          >
            Retry
          </button>
        </div>
      ) : loading ? (
        <div className="p-8 text-sm text-muted-foreground">Loading users…</div>
      ) : (
        <div className="divide-y divide-border">
          {users.map((person) => (
            <button
              key={person.id}
              onClick={() => setSelected(person)}
              className="flex w-full items-center justify-between gap-4 px-6 py-5 text-left transition-colors hover:bg-muted/50 sm:px-8"
            >
              <div className="flex min-w-0 items-center gap-3">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[var(--cm-surface-elevated)] text-[var(--cm-gold)]">
                  <UserRound className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{person.full_name}</p>
                  <p className="mt-1 truncate text-xs text-muted-foreground">{person.email}</p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                {person.is_blocked && <Badge tone="solid">Blocked</Badge>}
                <Badge tone={person.role === "admin" ? "solid" : "outline"}>{person.role}</Badge>
                <Edit3 className="h-4 w-4 text-ink-faint" />
              </div>
            </button>
          ))}
          {!users.length && (
            <div className="p-10 text-center text-sm text-muted-foreground">
              No profiles found yet.
            </div>
          )}
        </div>
      )}
      {selected && (
        <UserDrawer
          profile={selected}
          onClose={() => setSelected(null)}
          onSaved={() => {
            setSelected(null);
            void load();
          }}
        />
      )}
    </Card>
  );
}

function UserDrawer({
  profile,
  onClose,
  onSaved,
}: {
  profile: Profile;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [name, setName] = useState(profile.full_name);
  const [phone, setPhone] = useState(profile.phone ?? "");
  const [role, setRole] = useState<UserRole>(profile.role);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [blockReason, setBlockReason] = useState("");
  const [blockBusy, setBlockBusy] = useState(false);
  const [showBlockForm, setShowBlockForm] = useState(false);

  const save = async () => {
    setSaving(true);
    setError("");
    const payload = {
      full_name: name.trim(),
      phone: phone.trim() || null,
      role,
      updated_at: new Date().toISOString(),
    };
    if (!payload.full_name) {
      setError("Name is required.");
      setSaving(false);
      return;
    }
    const { error: updateError } = await supabase
      .from("profiles")
      .update(payload)
      .eq("id", profile.id);
    if (updateError) {
      setError(updateError.message);
      setSaving(false);
      return;
    }
    setSaving(false);
    onSaved();
  };

  const toggleBlock = async (nextBlocked: boolean) => {
    if (nextBlocked && !blockReason.trim()) {
      setError("Add a reason before blocking this student.");
      setShowBlockForm(true);
      return;
    }
    setBlockBusy(true);
    setError("");

    // Goes through the server-side RPC (not a plain table update) so the
    // account-status notification always fires from one place.
    const { error: rpcError } = await supabase.rpc("set_user_blocked", {
      p_user_id: profile.id,
      p_blocked: nextBlocked,
      p_reason: nextBlocked ? blockReason.trim() : null,
    });

    if (rpcError) {
      setError(rpcError.message);
      setBlockBusy(false);
      return;
    }

    setBlockBusy(false);
    setShowBlockForm(false);
    onSaved();
  };

  return (
    <div className="fixed inset-0 z-[100] flex justify-end bg-black/20 backdrop-blur-[2px]">
      <button
        type="button"
        className="absolute inset-0 cursor-default"
        aria-label="Close user editor"
        onClick={onClose}
      />
      <aside className="relative z-10 flex h-full w-full max-w-[430px] flex-col border-l border-[var(--cm-border)] bg-[var(--cm-bg-elevated)] shadow-[-25px_0_70px_rgba(45,33,20,0.16)]">
        <div className="flex items-center justify-between border-b border-[var(--cm-border)] px-6 py-5">
          <div>
            <p className="eyebrow">User profile</p>
            <h2 className="mt-2 text-xl font-medium">Edit account</h2>
          </div>
          <button
            onClick={onClose}
            className="rounded-full border border-[var(--cm-border)] bg-[var(--cm-bg-elevated)]/70 p-2"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="flex-1 space-y-5 overflow-y-auto px-6 py-6">
          <div className="rounded-2xl border border-[var(--cm-border)] bg-[var(--cm-bg-elevated)]/70 p-4">
            <div className="flex items-center gap-3">
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-[var(--cm-surface-elevated)] text-[var(--cm-gold)]">
                <UserRound className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <p className="font-medium">{profile.full_name}</p>
                <p className="mt-1 flex items-center gap-1 truncate text-xs text-[var(--cm-text-muted)]">
                  <Mail className="h-3 w-3" />
                  {profile.email}
                </p>
                {profile.phone && (
                  <p className="mt-1 flex items-center gap-1 text-xs text-[var(--cm-text-muted)]">
                    <Phone className="h-3 w-3" />
                    {profile.phone}
                  </p>
                )}
              </div>
              {profile.is_blocked && (
                <Badge tone="solid" className="ml-auto shrink-0">
                  Blocked
                </Badge>
              )}
            </div>
          </div>

          <div className="rounded-2xl border border-[var(--cm-border)] bg-[var(--cm-bg-elevated)]/70 p-4">
            <p className="eyebrow">Access</p>
            {profile.is_blocked ? (
              <>
                <p className="mt-2 text-sm text-[var(--cm-text-muted)]">
                  This student is blocked and cannot create new requests.
                  {profile.blocked_reason ? ` Reason: ${profile.blocked_reason}` : ""}
                </p>
                <button
                  type="button"
                  onClick={() => void toggleBlock(false)}
                  disabled={blockBusy}
                  className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-hairline px-4 py-3 text-sm font-medium transition-colors hover:bg-muted disabled:opacity-50"
                >
                  <ShieldCheck className="h-4 w-4" />
                  {blockBusy ? "Unblocking…" : "Unblock student"}
                </button>
              </>
            ) : showBlockForm ? (
              <div className="mt-3 space-y-3">
                <Field label="Reason for blocking">
                  <Textarea
                    value={blockReason}
                    onChange={(e) => setBlockReason(e.target.value)}
                    placeholder="e.g. Repeated non-payment after delivery"
                  />
                </Field>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    onClick={() => setShowBlockForm(false)}
                    className="flex-1"
                  >
                    Cancel
                  </Button>
                  <Button
                    onClick={() => void toggleBlock(true)}
                    loading={blockBusy}
                    className="flex-1"
                  >
                    Confirm block
                  </Button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setShowBlockForm(true)}
                className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-red-200 px-4 py-3 text-sm text-red-700 transition-colors hover:bg-red-50"
              >
                <Ban className="h-4 w-4" />
                Block student
              </button>
            )}
          </div>
          <Field label="Full name">
            <Input value={name} onChange={(e) => setName(e.target.value)} />
          </Field>
          <Field label="Phone">
            <Input value={phone} onChange={(e) => setPhone(e.target.value)} />
          </Field>
          <Field label="Role">
            <Select value={role} onChange={(e) => setRole(e.target.value as UserRole)}>
              <option value="student">Student</option>
              <option value="admin">Admin</option>
            </Select>
          </Field>
          {error && (
            <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {error}
            </p>
          )}
        </div>
        <div className="border-t border-[var(--cm-border)] bg-[var(--cm-surface)] p-5">
          <Button onClick={() => void save()} loading={saving} className="w-full">
            Save profile
          </Button>
        </div>
      </aside>
    </div>
  );
}
