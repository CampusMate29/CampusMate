import {
  forwardRef,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from "react";
import { Loader2, CheckCircle2, AlertCircle, X, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

/* ------------------------------------------------------------------ *
 * CampusMate cinematic kit
 * Pill geometry, hairline borders, glass surfaces, monochrome ink.
 * ------------------------------------------------------------------ */

export function Logo({ compact = false, navbar = false }: { compact?: boolean; navbar?: boolean }) {
  if (compact) {
    return (
      <img
        src="/campusmate-favicon.png"
        alt="CampusMate"
        width={512}
        height={512}
        className="h-9 w-9 object-contain"
        decoding="async"
      />
    );
  }

  if (navbar) {
    return (
      <span className="relative block h-auto w-[118px] sm:w-[148px]">
        <img
          src="/campusmate-logo.png"
          alt="CampusMate — Your Academic Sidekick"
          width={740}
          height={295}
          className="block h-auto w-full object-contain dark:hidden"
          decoding="async"
          fetchPriority="high"
        />
        <img
          src="/campusmate-logo-dark.png"
          alt="CampusMate — Your Academic Sidekick"
          width={740}
          height={295}
          className="hidden h-auto w-full object-contain dark:block"
          decoding="async"
          fetchPriority="high"
        />
      </span>
    );
  }

  return (
    <span className="flex min-w-0 flex-col items-start">
      <img
        src="/campusmate-wordmark.png"
        alt="CampusMate"
        width={740}
        height={270}
        className="h-auto w-[136px] object-contain sm:w-[176px]"
        decoding="async"
      />
      <span className="-mt-px w-full whitespace-nowrap text-center text-[5px] font-medium uppercase tracking-[0.2em] text-[var(--cm-text)]/75 sm:text-[6px]">
        Your academic sidekick
      </span>
    </span>
  );
}

type ButtonVariant = "primary" | "outline" | "ghost" | "invert" | "danger";
type ButtonSize = "sm" | "md" | "lg";

const buttonBase =
  "inline-flex items-center justify-center gap-2 rounded-full whitespace-nowrap font-medium transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-40";

const buttonVariants: Record<ButtonVariant, string> = {
  primary:
    "bg-primary text-primary-foreground hover:bg-primary/88 active:scale-[0.985] shadow-[var(--shadow-lift)]",
  outline:
    "border border-hairline bg-background text-foreground hover:bg-foreground hover:text-background active:scale-[0.985]",
  ghost: "text-muted-foreground hover:text-foreground hover:bg-muted",
  invert:
    "border border-background/70 bg-transparent text-background hover:bg-background hover:text-foreground",
  danger: "bg-destructive text-destructive-foreground hover:bg-destructive/90",
};

const buttonSizes: Record<ButtonSize, string> = {
  sm: "min-h-9 px-4 text-[13px]",
  md: "min-h-11 px-5 text-sm",
  lg: "min-h-13 px-7 text-[15px]",
};

export const Button = forwardRef<
  HTMLButtonElement,
  ButtonHTMLAttributes<HTMLButtonElement> & {
    variant?: ButtonVariant;
    size?: ButtonSize;
    loading?: boolean;
  }
>(function Button(
  { className, variant = "primary", size = "md", loading, children, disabled, ...props },
  ref,
) {
  return (
    <button
      ref={ref}
      className={cn(buttonBase, buttonVariants[variant], buttonSizes[size], className)}
      disabled={disabled || loading}
      {...props}
    >
      {loading && <Loader2 className="h-4 w-4 animate-spin" />}
      {children}
    </button>
  );
});

/** Hero-style translucent pill link/button. */
export function Pill({ className, children, ...props }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      className={cn(
        "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full border border-hairline bg-background px-4 py-[0.35em] text-[13px] text-foreground transition-colors duration-200 hover:bg-foreground hover:text-background sm:text-[15px]",
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
}

const fieldBase =
  "w-full rounded-2xl border border-border bg-background text-[15px] text-foreground outline-none transition-all duration-200 placeholder:text-ink-faint hover:border-foreground/25 focus:border-foreground focus:ring-4 focus:ring-foreground/8";

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(
  function Input({ className, ...props }, ref) {
    return <input ref={ref} className={cn(fieldBase, "h-12 px-4", className)} {...props} />;
  },
);

export const Textarea = forwardRef<
  HTMLTextAreaElement,
  TextareaHTMLAttributes<HTMLTextAreaElement>
>(function Textarea({ className, ...props }, ref) {
  return (
    <textarea
      ref={ref}
      className={cn(fieldBase, "min-h-36 resize-y px-4 py-3 leading-7", className)}
      {...props}
    />
  );
});

export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement>>(
  function Select({ className, children, ...props }, ref) {
    return (
      <span className="relative block">
        <select
          ref={ref}
          className={cn(fieldBase, "h-12 appearance-none px-4 pr-11", className)}
          {...props}
        >
          {children}
        </select>
        <ChevronDown className="pointer-events-none absolute right-4 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint" />
      </span>
    );
  },
);

export function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string | undefined;
  children: ReactNode;
}) {
  return (
    <label className="block space-y-2.5">
      <span className="flex flex-col items-start gap-1 sm:flex-row sm:items-start sm:justify-between sm:gap-3">
        <span className="eyebrow shrink-0 text-foreground">{label}</span>
        {hint && (
          <span className="min-w-0 break-words text-left text-xs font-normal leading-4 text-ink-faint sm:text-right">
            {hint}
          </span>
        )}
      </span>
      {children}
    </label>
  );
}

export function Card({
  children,
  className,
  interactive = false,
}: {
  children: ReactNode;
  className?: string;
  interactive?: boolean;
}) {
  return (
    <div
      className={cn(
        "rounded-3xl border border-hairline bg-card text-card-foreground shadow-[var(--shadow-lift)]",
        interactive &&
          "transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-1 hover:shadow-[var(--shadow-float)]",
        className,
      )}
    >
      {children}
    </div>
  );
}

export function Badge({
  children,
  className,
  tone = "muted",
}: {
  children: ReactNode;
  className?: string;
  tone?: "muted" | "solid" | "outline";
}) {
  const tones = {
    muted: "border-border bg-muted text-muted-foreground",
    solid: "border-foreground bg-foreground text-background",
    outline: "border-foreground/25 bg-transparent text-foreground",
  };
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-medium uppercase tracking-[0.09em]",
        tones[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("animate-pulse rounded-xl bg-muted", className)} />;
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
}: {
  icon: React.ElementType;
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex min-h-64 flex-col items-center justify-center px-6 py-14 text-center">
      <div className="mb-5 grid h-12 w-12 place-items-center rounded-full border border-hairline text-ink-faint">
        <Icon className="h-5 w-5" />
      </div>
      <h3 className="display-md text-xl">{title}</h3>
      <p className="mt-2 max-w-sm text-sm leading-7 text-muted-foreground">{description}</p>
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}

export function Toast({
  message,
  type = "success",
  onClose,
}: {
  message: string;
  type?: "success" | "error";
  onClose: () => void;
}) {
  return (
    <div className="fade-up glass fixed bottom-5 left-5 right-5 z-50 flex items-center gap-3 rounded-full px-5 py-3.5 shadow-[var(--shadow-float)] sm:left-auto sm:right-6 sm:max-w-sm">
      <span className={type === "success" ? "text-success" : "text-destructive"}>
        {type === "success" ? (
          <CheckCircle2 className="h-[18px] w-[18px]" />
        ) : (
          <AlertCircle className="h-[18px] w-[18px]" />
        )}
      </span>
      <p className="min-w-0 flex-1 text-sm text-foreground">{message}</p>
      <button
        onClick={onClose}
        className="shrink-0 rounded-full p-1 text-ink-faint transition-colors hover:text-foreground"
        aria-label="Dismiss notification"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}

/**
 * Inline form/section-level error or success banner. Uses the semantic
 * destructive/success tokens (not hardcoded Tailwind red/emerald) so it
 * renders with correct contrast in both light and dark mode, and keeps the
 * "rounded-xl border ... px-3 py-2 text-xs" banner styling consistent
 * instead of being re-implemented slightly differently on every page.
 */
export function InlineNotice({
  children,
  tone = "error",
  className,
}: {
  children: ReactNode;
  tone?: "error" | "success";
  className?: string;
}) {
  const tones = {
    error: "border-destructive/20 bg-destructive/10 text-destructive",
    success: "border-success/20 bg-success/10 text-success",
  };
  return (
    <p className={cn("rounded-xl border px-3 py-2 text-xs", tones[tone], className)}>
      {children}
    </p>
  );
}

export function PageIntro({
  eyebrow,
  title,
  description,
}: {
  eyebrow: string;
  title: string;
  description: string;
}) {
  return (
    <header className="mx-auto w-full max-w-6xl px-5 pb-14 pt-14 sm:px-8 sm:pt-20">
      <p className="eyebrow">{eyebrow}</p>
      <h1 className="display-lg mt-6 max-w-3xl">{title}</h1>
      <p className="mt-6 max-w-xl text-[15px] leading-8 text-muted-foreground">{description}</p>
    </header>
  );
}
