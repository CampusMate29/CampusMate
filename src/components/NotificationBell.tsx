import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { Bell } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import type { Notification } from "@/lib/types";
import { useRealtimeRefresh } from "@/lib/useRealtimeRefresh";

function timeAgo(iso: string) {
  const diffMs = Date.now() - new Date(iso).getTime();
  const minutes = Math.floor(diffMs / 60_000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

/**
 * Reuses the existing `notifications` table/rows — every workflow event
 * already inserts a row server-side (request submitted, quote confirmed,
 * payment received, deliverable ready, cancellations, blocking, etc). This
 * component is just the missing read/display surface for them.
 */
export function NotificationBell({ mobile = false }: { mobile?: boolean }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loaded, setLoaded] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  const unreadCount = notifications.filter((notification) => !notification.is_read).length;

  const load = async () => {
    if (!user) return;
    const { data } = await supabase
      .from("notifications")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(30);
    setNotifications((data as Notification[] | null) ?? []);
    setLoaded(true);
  };

  useEffect(() => {
    if (!user) return;
    void load();
    // Realtime handles new notifications immediately; this is just a
    // long-interval safety net in case a connection silently drops.
    const interval = window.setInterval(() => void load(), 120_000);
    return () => window.clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  useRealtimeRefresh(["notifications"], () => void load(), {
    enabled: !!user,
    filter: `user_id=eq.${user?.id ?? ""}`,
  });

  useEffect(() => {
    if (!open) return;
    const onClickOutside = (event: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onClickOutside);
    return () => document.removeEventListener("mousedown", onClickOutside);
  }, [open]);

  if (!user) return null;

  const toggleOpen = () => {
    setOpen((current) => !current);
    if (!loaded) void load();
  };

  const markAllRead = async () => {
    await supabase.from("notifications").update({ is_read: true }).eq("user_id", user.id);
    void load();
  };

  const openNotification = async (notification: Notification) => {
    if (!notification.is_read) {
      void supabase.from("notifications").update({ is_read: true }).eq("id", notification.id);
      setNotifications((current) =>
        current.map((item) => (item.id === notification.id ? { ...item, is_read: true } : item)),
      );
    }
    setOpen(false);
    if (notification.link) void navigate({ to: notification.link });
  };

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        onClick={toggleOpen}
        aria-label={unreadCount > 0 ? `${unreadCount} unread notifications` : "Notifications"}
        className={
          mobile
            ? "relative grid h-11 w-11 shrink-0 place-items-center rounded-full border border-[var(--cm-border)] bg-[var(--cm-bg-elevated)] text-[var(--cm-text)] shadow-[var(--cm-shadow)] transition-all hover:scale-[1.03]"
            : "relative grid h-10 w-10 shrink-0 place-items-center rounded-full border border-[var(--cm-border)] bg-[var(--cm-bg-elevated)] text-[var(--cm-text)] shadow-sm transition-all hover:scale-[1.03]"
        }
      >
        <Bell className="h-4 w-4" />
        {unreadCount > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-medium text-destructive-foreground">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="fixed inset-x-3 top-[calc(env(safe-area-inset-top)+4.5rem)] z-[120] mx-auto max-w-[calc(100vw-1.5rem)] overflow-hidden rounded-2xl border border-[var(--cm-border)] bg-[var(--cm-bg-elevated)] shadow-[var(--cm-shadow)] sm:absolute sm:inset-x-auto sm:right-0 sm:top-[calc(100%+0.6rem)] sm:w-[360px] sm:max-w-none">
          <div className="flex items-center justify-between border-b border-[var(--cm-border)] px-4 py-3">
            <p className="text-sm font-medium">Notifications</p>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={() => void markAllRead()}
                className="text-xs text-[var(--cm-text-muted)] hover:underline"
              >
                Mark all read
              </button>
            )}
          </div>
          <div className="max-h-[60vh] overflow-y-auto sm:max-h-[420px]">
            {notifications.length === 0 ? (
              <p className="px-4 py-8 text-center text-sm text-[var(--cm-text-muted)]">
                You&rsquo;re all caught up.
              </p>
            ) : (
              notifications.map((notification) => (
                <button
                  key={notification.id}
                  type="button"
                  onClick={() => void openNotification(notification)}
                  className={`flex w-full flex-col items-start gap-1 border-b border-[var(--cm-border)] px-4 py-3 text-left last:border-b-0 hover:bg-[var(--cm-surface)] ${
                    notification.is_read ? "" : "bg-[var(--cm-surface)]/60"
                  }`}
                >
                  <div className="flex w-full items-center gap-2">
                    {!notification.is_read && (
                      <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--cm-gold)]" />
                    )}
                    <p className="min-w-0 flex-1 truncate text-sm font-medium">
                      {notification.title}
                    </p>
                    <span className="shrink-0 text-[11px] text-[var(--cm-text-faint)]">
                      {timeAgo(notification.created_at)}
                    </span>
                  </div>
                  {notification.body && (
                    <p className="line-clamp-2 text-xs leading-5 text-[var(--cm-text-muted)]">
                      {notification.body}
                    </p>
                  )}
                </button>
              ))
            )}
          </div>
          <Link
            to="/dashboard"
            onClick={() => setOpen(false)}
            className="block border-t border-[var(--cm-border)] px-4 py-3 text-center text-xs font-medium text-[var(--cm-text-secondary)] hover:underline"
          >
            Go to dashboard
          </Link>
        </div>
      )}
    </div>
  );
}
