import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Eye, EyeOff, LockKeyhole, MailCheck } from "lucide-react";
import { Button, Field, Input, Toast } from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import { SiteHeader } from "@/components/AppShell";
import { PASSWORD_REQUIREMENTS, normalizeIndianPhone, validatePassword } from "@/lib/constants";

type AuthMode = "login" | "signup" | "forgot" | "reset";

export const Route = createFileRoute("/auth")({
  validateSearch: (search: Record<string, unknown>) => ({
    mode: (search["mode"] === "signup" || search["mode"] === "forgot" || search["mode"] === "reset"
      ? search["mode"]
      : "login") as AuthMode,
  }),
  head: () => ({
    meta: [
      { title: "Log in or Sign Up | CampusMate" },
      {
        name: "description",
        content:
          "Log in to CampusMate to start academic requests, track progress, manage files and access student resources.",
      },
      { name: "robots", content: "noindex, nofollow" },
      { property: "og:title", content: "Log in or Sign Up | CampusMate" },
      {
        property: "og:description",
        content: "Access your CampusMate student workspace.",
      },
      { property: "og:type", content: "website" },
    ],
  }),
  component: AuthPage,
});

function PasswordField({
  label,
  value,
  onChange,
  placeholder,
  autoComplete,
  hint,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  autoComplete: string;
  hint?: string | undefined;
}) {
  const [visible, setVisible] = useState(false);

  return (
    <Field label={label} hint={hint}>
      <div className="relative">
        <Input
          required
          minLength={8}
          type={visible ? "text" : "password"}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder={placeholder}
          autoComplete={autoComplete}
          className="pr-12"
        />
        <button
          type="button"
          onClick={() => setVisible((current) => !current)}
          className="absolute right-3 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full text-ink-faint transition-colors hover:bg-muted hover:text-foreground"
          aria-label={visible ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`}
        >
          {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        </button>
      </div>
    </Field>
  );
}

type PasswordStrength = "weak" | "medium" | "strong";

const STRENGTH_META: Record<
  PasswordStrength,
  { label: string; barClass: string; widthClass: string; textClass: string }
> = {
  weak: {
    label: "Weak",
    barClass: "bg-destructive",
    widthClass: "w-1/3",
    textClass: "text-destructive",
  },
  medium: {
    label: "Medium",
    barClass: "bg-warning",
    widthClass: "w-2/3",
    textClass: "text-warning",
  },
  strong: {
    label: "Strong",
    barClass: "bg-success",
    widthClass: "w-full",
    textClass: "text-success",
  },
};

function getPasswordStrength(password: string): PasswordStrength {
  const rulesMet = [
    password.length >= PASSWORD_REQUIREMENTS.minLength,
    PASSWORD_REQUIREMENTS.uppercase.test(password),
    PASSWORD_REQUIREMENTS.lowercase.test(password),
    PASSWORD_REQUIREMENTS.number.test(password),
    PASSWORD_REQUIREMENTS.special.test(password),
  ].filter(Boolean).length;

  if (rulesMet >= 5) return "strong";
  if (rulesMet >= 3) return "medium";
  return "weak";
}

function PasswordStrengthMeter({ password }: { password: string }) {
  if (!password) return null;

  const strength = getPasswordStrength(password);
  const meta = STRENGTH_META[strength];

  return (
    <div className="flex items-center gap-3 pt-1" aria-live="polite">
      <div className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-muted">
        <div
          className={`h-full rounded-full transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${meta.barClass} ${meta.widthClass}`}
        />
      </div>
      <span className={`shrink-0 text-xs font-medium ${meta.textClass}`}>{meta.label}</span>
    </div>
  );
}

function AuthPage() {
  const { mode } = Route.useSearch();
  const navigate = useNavigate();
  const {
    user,
    signIn,
    signUp,
    signInWithGoogle,
    resetPassword,
    updatePassword,
    passwordRecovery,
    getLoginAttemptStatus,
  } = useAuth();

  const [currentMode, setCurrentMode] = useState<AuthMode>(mode);
  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: "",
    password: "",
    confirmPassword: "",
  });
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [loginAttemptsRemaining, setLoginAttemptsRemaining] = useState(3);
  const [loginLockedUntil, setLoginLockedUntil] = useState<number | null>(null);

  useEffect(() => {
    if (passwordRecovery) {
      setCurrentMode("reset");
      setError("");
    } else if (mode !== "reset") {
      setCurrentMode(mode);
    }
  }, [mode, passwordRecovery]);

  useEffect(() => {
    if (currentMode !== "login") {
      setLoginAttemptsRemaining(3);
      setLoginLockedUntil(null);
      return;
    }

    const status = getLoginAttemptStatus(form.email);
    setLoginAttemptsRemaining(status.attemptsRemaining);
    setLoginLockedUntil(status.lockedUntil);
  }, [currentMode, form.email, getLoginAttemptStatus]);

  useEffect(() => {
    if (user && currentMode !== "reset") {
      void navigate({ to: "/dashboard" });
    }
  }, [currentMode, navigate, user]);

  const title =
    currentMode === "login"
      ? "Welcome back"
      : currentMode === "signup"
        ? "Create your account"
        : currentMode === "forgot"
          ? "Reset your password"
          : "Choose a new password";

  const description =
    currentMode === "forgot"
      ? "Enter the email linked to your account. We'll send a secure password reset link."
      : currentMode === "reset"
        ? "Choose a new password for your CampusMate account. Use at least 8 characters."
        : "A calm workspace for your next academic milestone.";

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    setToast(null);

    let result;

    if (currentMode === "login") {
      result = await signIn(form.email, form.password);
    } else if (currentMode === "signup") {
      if (!form.name.trim()) {
        setSaving(false);
        setError("Enter your full name.");
        return;
      }

      const passwordError = validatePassword(form.password);
      if (passwordError) {
        setSaving(false);
        setError(passwordError);
        return;
      }

      if (form.password !== form.confirmPassword) {
        setSaving(false);
        setError("The passwords do not match.");
        return;
      }

      if (!normalizeIndianPhone(form.phone)) {
        setSaving(false);
        setError("Enter a valid mobile number.");
        return;
      }

      result = await signUp(form.name, form.email, form.phone, form.password);
    } else if (currentMode === "forgot") {
      result = await resetPassword(form.email);
    } else {
      const passwordError = validatePassword(form.password);
      if (passwordError) {
        setSaving(false);
        setError(passwordError);
        return;
      }

      if (form.password !== form.confirmPassword) {
        setSaving(false);
        setError("The passwords do not match.");
        return;
      }

      result = await updatePassword(form.password);
    }

    setSaving(false);

    if (result.error) {
      setError(result.error.message);

      if (currentMode === "login") {
        setLoginAttemptsRemaining(result.attemptsRemaining ?? 0);
        setLoginLockedUntil(result.lockedUntil ?? null);
      }
      return;
    }

    if (currentMode === "login") {
      setLoginAttemptsRemaining(3);
      setLoginLockedUntil(null);
      return;
    }

    if (currentMode === "forgot") {
      setToast("If an account exists for that email, a secure reset link has been sent.");
      setForm((current) => ({ ...current, password: "", confirmPassword: "" }));
      return;
    }

    if (currentMode === "reset") {
      setToast("Password updated successfully. Taking you to your workspace…");
      setForm((current) => ({ ...current, password: "", confirmPassword: "" }));
      setCurrentMode("login");
      await navigate({ to: "/dashboard" });
      return;
    }

    if (currentMode === "signup") {
      setToast("Verification email sent. Please verify your email.");
      setForm((current) => ({ ...current, password: "", confirmPassword: "" }));
      setCurrentMode("login");
    }
  };

  const google = async () => {
    setError("");
    const result = await signInWithGoogle();
    if (result.error) setError(result.error.message);
  };

  const switchMode = (nextMode: AuthMode) => {
    setError("");
    setToast(null);
    setCurrentMode(nextMode);
  };

  return (
    <>
      <SiteHeader />

      <div className="grid min-h-screen lg:grid-cols-[1fr_minmax(0,560px)]">
        <aside className="grain relative hidden flex-col justify-between bg-foreground p-10 pt-28 text-background lg:flex lg:p-14 lg:pt-32">
          <div className="relative z-10">
            <p className="eyebrow text-background/55">The Support Team</p>
            <p className="display-lg mt-8 max-w-md">Good work starts with the right support.</p>
            <p className="mt-8 max-w-sm text-sm leading-8 text-background/65">
              One calm, private workspace for briefs, progress and deliverables.
            </p>
          </div>
          <span className="relative z-10 text-xs text-background/40">
            © {new Date().getFullYear()} CampusMate
          </span>
        </aside>

        <main className="flex min-h-screen items-center justify-center bg-background px-5 pb-12 pt-[104px] sm:px-10 sm:pt-[112px]">
          <div className="w-full max-w-sm">
            <div className="mb-8 flex items-center gap-3 lg:hidden">
              <span className="grid h-14 w-14 shrink-0 place-items-center overflow-hidden rounded-2xl bg-[var(--cm-surface-elevated)]">
                <img
                  src="/campusmate-mascot.png"
                  alt=""
                  aria-hidden="true"
                  className="h-full w-full object-cover object-[58%_40%]"
                />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-medium text-foreground">CampusMate account</p>
                <p className="text-xs text-muted-foreground">Secure student workspace</p>
              </div>
            </div>

            <h1 className="display-lg text-4xl">{title}</h1>
            <p className="mt-4 text-sm leading-7 text-muted-foreground">{description}</p>

            {currentMode === "forgot" && (
              <div className="mt-7 rounded-3xl border border-[var(--cm-border)] bg-[var(--cm-surface)] p-5">
                <div className="flex gap-3">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[var(--cm-bg-elevated)]/70 text-[var(--cm-gold)]">
                    <MailCheck className="h-4 w-4" />
                  </span>
                  <div>
                    <p className="text-sm font-medium text-[var(--cm-text)]">Check your inbox</p>
                    <p className="mt-1 text-xs leading-5 text-[var(--cm-text-muted)]">
                      The reset link expires according to your Supabase authentication settings. If
                      you don't see it, check spam and make sure the email address is correct.
                    </p>
                  </div>
                </div>
              </div>
            )}

            {currentMode === "reset" && (
              <div className="mt-7 rounded-3xl border border-[var(--cm-border)] bg-[var(--cm-surface)] p-5">
                <p className="eyebrow text-[var(--cm-gold)]">Secure password reset</p>
                <p className="mt-2 text-sm leading-6 text-[var(--cm-text-secondary)]">
                  This page is available only through a valid password-recovery session.
                </p>
              </div>
            )}

            {currentMode !== "forgot" && currentMode !== "reset" && (
              <button
                type="button"
                onClick={() => void google()}
                className="mt-8 flex h-12 w-full items-center justify-center gap-3 rounded-full border border-hairline text-sm text-foreground transition-colors hover:bg-foreground hover:text-background"
              >
                Continue with Google
              </button>
            )}

            {currentMode !== "reset" && (
              <div className="my-7 flex items-center gap-4 text-xs text-ink-faint">
                <span className="h-px flex-1 bg-border" />
                or continue with email
                <span className="h-px flex-1 bg-border" />
              </div>
            )}

            <form onSubmit={submit} className="space-y-5">
              {currentMode === "signup" && (
                <>
                  <Field label="Full name">
                    <Input
                      required
                      autoComplete="name"
                      value={form.name}
                      onChange={(event) => setForm({ ...form, name: event.target.value })}
                      placeholder="Your full name"
                    />
                  </Field>
                  <Field label="Mobile number" hint="10 digits">
                    <Input
                      required
                      type="tel"
                      inputMode="numeric"
                      autoComplete="tel"
                      value={form.phone}
                      onChange={(event) => setForm({ ...form, phone: event.target.value })}
                      placeholder="987xx xxxxx"
                    />
                  </Field>
                </>
              )}

              {currentMode !== "reset" && (
                <Field label="Email">
                  <Input
                    required
                    type="email"
                    autoComplete="email"
                    value={form.email}
                    onChange={(event) => setForm({ ...form, email: event.target.value })}
                    placeholder="you@example.com"
                  />
                </Field>
              )}

              {(currentMode === "login" || currentMode === "signup") && (
                <div className="space-y-2.5">
                  <PasswordField
                    label="Password"
                    value={form.password}
                    onChange={(password) => setForm({ ...form, password })}
                    placeholder="Create a strong password"
                    autoComplete={currentMode === "login" ? "current-password" : "new-password"}
                  />
                  {currentMode === "signup" && <PasswordStrengthMeter password={form.password} />}
                </div>
              )}

              {currentMode === "signup" && (
                <PasswordField
                  label="Confirm password"
                  value={form.confirmPassword}
                  onChange={(confirmPassword) => setForm({ ...form, confirmPassword })}
                  placeholder="Repeat your password"
                  autoComplete="new-password"
                />
              )}

              {currentMode === "reset" && (
                <>
                  <PasswordField
                    label="New password"
                    value={form.password}
                    onChange={(password) => setForm({ ...form, password })}
                    placeholder="Create a strong password"
                    autoComplete="new-password"
                    hint="8+ chars · uppercase · lowercase · number · special character"
                  />
                  <PasswordField
                    label="Confirm new password"
                    value={form.confirmPassword}
                    onChange={(confirmPassword) => setForm({ ...form, confirmPassword })}
                    placeholder="Repeat your new password"
                    autoComplete="new-password"
                  />
                </>
              )}

              {error && (
                <p className="rounded-2xl border border-destructive/30 bg-destructive/8 px-4 py-3 text-sm leading-6 text-destructive">
                  {error}
                </p>
              )}

              {currentMode === "login" && loginAttemptsRemaining < 3 && !loginLockedUntil && (
                <p className="text-xs text-muted-foreground">
                  {loginAttemptsRemaining} login attempt
                  {loginAttemptsRemaining === 1 ? "" : "s"} remaining.
                </p>
              )}

              {currentMode === "login" && loginLockedUntil && (
                <p className="rounded-2xl border border-destructive/30 bg-destructive/8 px-4 py-3 text-sm leading-6 text-destructive">
                  Log in is temporarily locked after 3 failed attempts. Please try again in 15
                  minutes.
                </p>
              )}

              <Button
                className="w-full"
                size="lg"
                type="submit"
                loading={saving}
                disabled={currentMode === "login" && Boolean(loginLockedUntil)}
              >
                {currentMode === "login"
                  ? "Log in"
                  : currentMode === "signup"
                    ? "Sign Up"
                    : currentMode === "forgot"
                      ? "Send reset link"
                      : "Update password"}
              </Button>
            </form>

            <div className="mt-7 flex flex-wrap justify-center gap-x-2 gap-y-3 text-center text-sm text-muted-foreground">
              {currentMode === "login" && (
                <>
                  <span>New here?</span>
                  <button
                    type="button"
                    onClick={() => switchMode("signup")}
                    className="text-foreground underline underline-offset-4"
                  >
                    Sign Up
                  </button>
                  <button
                    type="button"
                    onClick={() => switchMode("forgot")}
                    className="basis-full text-xs text-ink-faint hover:text-foreground"
                  >
                    Forgot password?
                  </button>
                </>
              )}

              {currentMode === "signup" && (
                <>
                  <span>Already have an account?</span>
                  <button
                    type="button"
                    onClick={() => switchMode("login")}
                    className="text-foreground underline underline-offset-4"
                  >
                    Log in
                  </button>
                </>
              )}

              {(currentMode === "forgot" || currentMode === "reset") && (
                <button
                  type="button"
                  onClick={() => switchMode("login")}
                  className="text-foreground underline underline-offset-4"
                >
                  Back to Log in
                </button>
              )}
            </div>
          </div>
        </main>
      </div>

      {toast && <Toast message={toast} onClose={() => setToast(null)} />}
    </>
  );
}
