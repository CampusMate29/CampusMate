import { useEffect, useState } from "react";
import { Download, FileText, LockKeyhole, X } from "lucide-react";
import { Badge, Button } from "@/components/ui";
import { supabase } from "@/integrations/supabase/client";
import { formatCurrency } from "@/lib/constants";
import type { Profile, Resource, ResourceFile } from "@/lib/types";
import { getResourceDownloadUrl } from "@/lib/payment.functions";
import { initiateResourcePayment } from "@/lib/payment-flow";

export function ResourceUnlockDrawer({
  resource,
  userId,
  profile,
  onClose,
}: {
  resource: Resource;
  userId: string;
  profile: Profile | null;
  onClose: () => void;
}) {
  const [files, setFiles] = useState<ResourceFile[]>([]);
  const [loading, setLoading] = useState(true);
  const [purchased, setPurchased] = useState(resource.visibility === "free");
  const [paying, setPaying] = useState(false);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [error, setError] = useState("");

  const isPaid = resource.visibility === "paid";
  const unlocked = !isPaid || purchased;

  useEffect(() => {
    const load = async () => {
      setLoading(true);

      const filesPromise = supabase
        .from("resource_files")
        .select("*")
        .eq("resource_id", resource.id)
        .order("created_at", { ascending: false });

      const purchasePromise = isPaid
        ? supabase
            .from("resource_purchases")
            .select("status")
            .eq("resource_id", resource.id)
            .eq("user_id", userId)
            .maybeSingle()
        : Promise.resolve({ data: null });

      const [filesResult, purchaseResult] = await Promise.all([filesPromise, purchasePromise]);
      setFiles((filesResult.data as ResourceFile[] | null) ?? []);
      if (isPaid)
        setPurchased((purchaseResult.data as { status?: string } | null)?.status === "paid");
      setLoading(false);
    };
    void load();
  }, [resource.id, userId, isPaid]);

  const pay = () => {
    setPaying(true);
    setError("");
    void initiateResourcePayment({
      resource,
      userId,
      profile,
      onSuccess: () => setPurchased(true),
      onError: (message) => setError(message),
      onSettled: () => setPaying(false),
    });
  };

  const download = async (file: ResourceFile) => {
    setDownloadingId(file.id);
    setError("");
    try {
      const result = await getResourceDownloadUrl({ data: { fileId: file.id } });
      window.open(result.url, "_blank", "noopener,noreferrer");
    } catch (downloadError) {
      setError(downloadError instanceof Error ? downloadError.message : "Could not open file.");
    } finally {
      setDownloadingId(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[110] flex justify-end bg-black/20 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label={resource.title}
    >
      <button
        type="button"
        className="absolute inset-0 cursor-default"
        aria-label="Close"
        onClick={onClose}
      />
      <aside className="relative z-10 flex h-full w-full max-w-[480px] flex-col border-l border-[var(--cm-border)] bg-[var(--cm-bg-elevated)] shadow-[-25px_0_70px_rgba(45,33,20,0.16)]">
        <div className="flex items-center justify-between border-b border-[var(--cm-border)] px-6 py-5">
          <div className="min-w-0">
            <p className="eyebrow">Resource</p>
            <h2 className="mt-2 truncate text-lg font-medium">{resource.title}</h2>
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
          {resource.description && (
            <p className="mb-6 text-sm leading-6 text-[var(--cm-text-muted)]">
              {resource.description}
            </p>
          )}

          {isPaid && !unlocked && (
            <div className="mb-6 rounded-2xl border border-[var(--cm-border)] bg-[var(--cm-surface)] p-6 text-center">
              <span className="mx-auto grid h-11 w-11 place-items-center rounded-full bg-[var(--cm-surface-elevated)] text-[var(--cm-gold)]">
                <LockKeyhole className="h-5 w-5" />
              </span>
              <p className="mt-4 text-sm font-medium">Locked until payment</p>
              <p className="mt-2 text-xs leading-5 text-[var(--cm-text-muted)]">
                Unlock this resource for {formatCurrency(resource.price)} to view and download the
                files below.
              </p>
              {error && <p className="mt-3 text-xs text-red-600">{error}</p>}
              <Button
                onClick={pay}
                loading={paying}
                className="mt-4 w-full whitespace-normal text-center leading-5"
              >
                Pay {formatCurrency(resource.price)} to unlock
              </Button>
            </div>
          )}

          <p className="mb-3 text-xs font-medium uppercase tracking-[0.09em] text-[var(--cm-text-faint)]">
            Files {unlocked && <Badge tone="solid">Unlocked</Badge>}
          </p>

          {loading ? (
            <p className="text-sm text-[var(--cm-text-muted)]">Loading files…</p>
          ) : files.length === 0 ? (
            <p className="text-sm text-[var(--cm-text-muted)]">
              No files uploaded for this resource yet.
            </p>
          ) : (
            <div className="space-y-3">
              {files.map((file) => (
                <div
                  key={file.id}
                  className="flex items-center gap-3 rounded-2xl border border-[var(--cm-border)] bg-[var(--cm-surface)] p-4"
                >
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[var(--cm-bg-elevated)]">
                    <FileText className="h-4 w-4 text-[var(--cm-gold)]" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{file.file_name}</p>
                    <p className="mt-1 text-xs text-[var(--cm-text-muted)]">
                      {file.file_size
                        ? `${(file.file_size / (1024 * 1024)).toFixed(1)} MB`
                        : "File"}
                    </p>
                  </div>
                  {unlocked ? (
                    <button
                      onClick={() => void download(file)}
                      disabled={downloadingId === file.id}
                      className="inline-flex shrink-0 items-center gap-2 rounded-full border border-[var(--cm-border)] px-3 py-2 text-xs disabled:opacity-50"
                    >
                      <Download className="h-3.5 w-3.5" />
                      {downloadingId === file.id ? "Opening…" : "Download"}
                    </button>
                  ) : (
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[var(--cm-border)] px-3 py-2 text-xs text-[var(--cm-text-faint)]">
                      <LockKeyhole className="h-3.5 w-3.5" /> Locked
                    </span>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}
