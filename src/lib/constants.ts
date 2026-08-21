import type { RequestStatus, PriorityLevel } from "./types";

export const STATUS_LABELS: Record<RequestStatus, string> = {
  submitted: "Submitted",
  under_review: "Under Review",
  price_confirmed: "Price Confirmed",
  awaiting_advance: "Awaiting Advance",
  in_progress: "In Progress",
  review: "In Review",
  completed: "Completed",
  awaiting_final_payment: "Awaiting Final Payment",
  delivered: "Delivered",
  rejected: "Rejected",
  cancelled: "Cancelled",
};

export const STATUS_ORDER: RequestStatus[] = [
  "submitted",
  "under_review",
  "price_confirmed",
  "awaiting_advance",
  "in_progress",
  "review",
  "completed",
  "awaiting_final_payment",
  "delivered",
];

// A student can still change request details while it's in these states.
// Once payment/work begins (in_progress and beyond), fields lock — the
// server-side `update_student_request` RPC enforces this too, this is just
// the UI-facing mirror of that same rule (see item #13 / #14: never trust
// only the frontend for this).
export const EDITABLE_REQUEST_STATUSES: RequestStatus[] = [
  "submitted",
  "under_review",
  "price_confirmed",
  "awaiting_advance",
];

export function isRequestEditable(status: RequestStatus): boolean {
  return EDITABLE_REQUEST_STATUSES.includes(status);
}

export const STATUS_COLORS: Record<RequestStatus, string> = {
  submitted: "border-border bg-muted text-muted-foreground",
  under_review: "border-border bg-muted text-foreground",
  price_confirmed: "border-foreground/20 bg-transparent text-foreground",
  awaiting_advance: "border-warning/40 bg-warning/10 text-foreground",
  in_progress: "border-foreground bg-foreground text-background",
  review: "border-foreground/20 bg-transparent text-foreground",
  completed: "border-success/40 bg-success/10 text-foreground",
  awaiting_final_payment: "border-warning/40 bg-warning/10 text-foreground",
  delivered: "border-success/40 bg-success/10 text-foreground",
  rejected: "border-destructive/30 bg-destructive/8 text-destructive",
  cancelled: "border-destructive/30 bg-destructive/8 text-destructive",
};

export const STATUS_DOT_COLORS: Record<RequestStatus, string> = {
  submitted: "bg-ink-faint",
  under_review: "bg-ink-muted",
  price_confirmed: "bg-foreground",
  awaiting_advance: "bg-warning",
  in_progress: "bg-foreground",
  review: "bg-foreground",
  completed: "bg-success",
  awaiting_final_payment: "bg-warning",
  delivered: "bg-success",
  rejected: "bg-destructive",
  cancelled: "bg-destructive",
};

export const PRIORITY_LABELS: Record<PriorityLevel, string> = {
  standard: "Standard",
  priority: "Priority",
  urgent: "Urgent",
};

// Fixed additional charges, not multipliers — mirrors public.priority_rules
// (level, fixed_charge). Used as a client-side default/preview only; the
// authoritative value always comes from the database (see request/index.tsx,
// which loads public.priority_rules and overrides these on mount so an
// admin's pricing changes reach students without a redeploy).
export const PRIORITY_FIXED_CHARGES: Record<PriorityLevel, number> = {
  standard: 0,
  priority: 10,
  urgent: 20,
};

// Turnaround-time messaging shown alongside priority pricing. Purely
// informational (doesn't affect price), so it's a static UI label rather
// than a DB column.
export const PRIORITY_TIMING_LABELS: Record<PriorityLevel, string> = {
  standard: "~2–3 days",
  priority: "~1–2 days",
  urgent: "Same-day completion",
};

export const PRIORITY_COLORS: Record<PriorityLevel, string> = {
  standard: "border-border bg-muted text-muted-foreground",
  priority: "border-foreground/20 bg-transparent text-foreground",
  urgent: "border-foreground bg-foreground text-background",
};

export const PRIORITY_DOT: Record<PriorityLevel, string> = {
  standard: "bg-ink-faint",
  priority: "bg-ink-muted",
  urgent: "bg-foreground",
};

export const PASSWORD_REQUIREMENTS = {
  minLength: 8,
  uppercase: /[A-Z]/,
  lowercase: /[a-z]/,
  number: /\d/,
  special: /[^A-Za-z0-9]/,
};

export function validatePassword(password: string): string | null {
  if (password.length < PASSWORD_REQUIREMENTS.minLength)
    return "Password must be at least 8 characters long.";
  if (!PASSWORD_REQUIREMENTS.uppercase.test(password))
    return "Password must include at least one uppercase letter.";
  if (!PASSWORD_REQUIREMENTS.lowercase.test(password))
    return "Password must include at least one lowercase letter.";
  if (!PASSWORD_REQUIREMENTS.number.test(password))
    return "Password must include at least one number.";
  if (!PASSWORD_REQUIREMENTS.special.test(password))
    return "Password must include at least one special character.";
  return null;
}

export function normalizeIndianPhone(value: string): string | null {
  const raw = value.trim();
  if (!raw || !/^[+()\d\s-]+$/.test(raw)) return null;
  const digits = raw.replace(/\D/g, "");

  if (digits.length === 10 && /^[6-9]\d{9}$/.test(digits)) return `+91${digits}`;
  if (digits.length === 11 && digits.startsWith("0") && /^[6-9]\d{9}$/.test(digits.slice(1)))
    return `+91${digits.slice(1)}`;
  if (digits.length === 12 && digits.startsWith("91") && /^[6-9]\d{9}$/.test(digits.slice(2)))
    return `+91${digits.slice(2)}`;

  return null;
}

export const ACCEPTED_FILE_TYPES = [
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-powerpoint",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  "application/zip",
  "application/x-zip-compressed",
  "image/png",
  "image/jpeg",
  "image/jpg",
  "image/webp",
];

export const MAX_FILE_SIZE = 25 * 1024 * 1024; // 25MB

export const ACCEPTED_FILE_EXTENSIONS = ".pdf,.doc,.docx,.ppt,.pptx,.zip,.png,.jpg,.jpeg,.webp";

export function formatCurrency(amount: number | null | undefined): string {
  if (amount === null || amount === undefined) return "—";
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatDate(date: string | null | undefined): string {
  if (!date) return "—";
  return new Date(date).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function formatDateTime(date: string | null | undefined): string {
  if (!date) return "—";
  return new Date(date).toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function timeAgo(date: string): string {
  const seconds = Math.floor((Date.now() - new Date(date).getTime()) / 1000);
  if (seconds < 60) return "just now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;
  const months = Math.floor(days / 30);
  if (months < 12) return `${months}mo ago`;
  return `${Math.floor(months / 12)}y ago`;
}

export function formatFileSize(bytes: number | null | undefined): string {
  if (!bytes) return "—";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/[\s_-]+/g, "-")
    .replace(/^-+|-+$/g, "");
}
