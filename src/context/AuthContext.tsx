import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { Session, User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import type { Profile } from "@/lib/types";
import { normalizeIndianPhone, validatePassword } from "@/lib/constants";

type AuthResult = {
  error: Error | null;
  attemptsRemaining?: number;
  lockedUntil?: number;
};

const MAX_LOGIN_ATTEMPTS = 3;
const LOGIN_LOCKOUT_MS = 15 * 60 * 1000;
const LOGIN_ATTEMPT_STORAGE_KEY = "campusmate-login-attempts";

type LoginAttemptRecord = {
  failedAttempts: number;
  lockedUntil: number | null;
};

function normalizeLoginEmail(email: string) {
  return email.trim().toLowerCase();
}

function readLoginAttempts(email: string): LoginAttemptRecord {
  if (typeof window === "undefined") return { failedAttempts: 0, lockedUntil: null };

  const normalizedEmail = normalizeLoginEmail(email);
  if (!normalizedEmail) return { failedAttempts: 0, lockedUntil: null };

  try {
    const stored = JSON.parse(localStorage.getItem(LOGIN_ATTEMPT_STORAGE_KEY) ?? "{}") as Record<
      string,
      LoginAttemptRecord
    >;
    const record = stored[normalizedEmail];

    if (!record) return { failedAttempts: 0, lockedUntil: null };

    if (record.lockedUntil && record.lockedUntil <= Date.now()) {
      delete stored[normalizedEmail];
      localStorage.setItem(LOGIN_ATTEMPT_STORAGE_KEY, JSON.stringify(stored));
      return { failedAttempts: 0, lockedUntil: null };
    }

    return {
      failedAttempts: Math.max(0, Math.min(MAX_LOGIN_ATTEMPTS, record.failedAttempts ?? 0)),
      lockedUntil: record.lockedUntil ?? null,
    };
  } catch {
    return { failedAttempts: 0, lockedUntil: null };
  }
}

function writeLoginAttempts(email: string, record: LoginAttemptRecord) {
  if (typeof window === "undefined") return;

  try {
    const normalizedEmail = normalizeLoginEmail(email);
    const stored = JSON.parse(localStorage.getItem(LOGIN_ATTEMPT_STORAGE_KEY) ?? "{}") as Record<
      string,
      LoginAttemptRecord
    >;
    stored[normalizedEmail] = record;
    localStorage.setItem(LOGIN_ATTEMPT_STORAGE_KEY, JSON.stringify(stored));
  } catch {
    // Login still works if browser storage is unavailable.
  }
}

function clearLoginAttempts(email: string) {
  if (typeof window === "undefined") return;

  try {
    const normalizedEmail = normalizeLoginEmail(email);
    const stored = JSON.parse(localStorage.getItem(LOGIN_ATTEMPT_STORAGE_KEY) ?? "{}") as Record<
      string,
      LoginAttemptRecord
    >;
    delete stored[normalizedEmail];
    localStorage.setItem(LOGIN_ATTEMPT_STORAGE_KEY, JSON.stringify(stored));
  } catch {
    // Ignore storage errors.
  }
}
type AuthUser = Pick<User, "id" | "email">;

type AuthContextValue = {
  session: Session | null;
  user: AuthUser | null;
  profile: Profile | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<AuthResult>;
  signUp: (fullName: string, email: string, phone: string, password: string) => Promise<AuthResult>;
  signInWithGoogle: () => Promise<AuthResult>;
  resetPassword: (email: string) => Promise<AuthResult>;
  updatePassword: (password: string) => Promise<AuthResult>;
  passwordRecovery: boolean;
  signOut: () => Promise<AuthResult>;
  getLoginAttemptStatus: (email: string) => {
    attemptsRemaining: number;
    lockedUntil: number | null;
  };
  refreshProfile: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [passwordRecovery, setPasswordRecovery] = useState(false);

  const syncProfile = useCallback(async (currentUser: User) => {
    const { data } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", currentUser.id)
      .maybeSingle();

    if (data) {
      setProfile(data as Profile);
      return;
    }

    const meta = (currentUser.user_metadata ?? {}) as Record<string, unknown>;
    const fullName =
      (typeof meta["full_name"] === "string" && meta["full_name"]) ||
      (typeof meta["name"] === "string" && meta["name"]) ||
      currentUser.email?.split("@")[0] ||
      "Student";

    const { data: created } = await supabase
      .from("profiles")
      .insert({
        id: currentUser.id,
        email: currentUser.email ?? "",
        full_name: fullName as string,
        phone: typeof meta["phone"] === "string" ? meta["phone"] : null,
        avatar_url: typeof meta["avatar_url"] === "string" ? meta["avatar_url"] : null,
      })
      .select()
      .maybeSingle();

    setProfile((created as Profile | null) ?? null);
  }, []);

  useEffect(() => {
    let mounted = true;

    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!mounted) return;
      setSession(nextSession);
      setLoading(false);
      if (_event === "PASSWORD_RECOVERY") setPasswordRecovery(true);

      if (nextSession?.user) {
        setTimeout(() => void syncProfile(nextSession.user), 0);
      } else {
        setProfile(null);
      }
    });

    void supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      setSession(data.session);
      setLoading(false);
      if (data.session?.user) void syncProfile(data.session.user);
    });

    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, [syncProfile]);

  const signIn = async (email: string, password: string): Promise<AuthResult> => {
    const normalizedEmail = normalizeLoginEmail(email);
    const attemptRecord = readLoginAttempts(normalizedEmail);

    if (attemptRecord.lockedUntil) {
      const minutes = Math.max(1, Math.ceil((attemptRecord.lockedUntil - Date.now()) / 60000));
      return {
        error: new Error(
          `Too many failed login attempts. Try again in about ${minutes} minute${minutes === 1 ? "" : "s"}.`,
        ),
        attemptsRemaining: 0,
        lockedUntil: attemptRecord.lockedUntil,
      };
    }

    const { data, error } = await supabase.auth.signInWithPassword({
      email: normalizedEmail,
      password,
    });

    if (!error) {
      // Email/password accounts must verify their email before they can use
      // the app. Google OAuth accounts skip this check entirely since they
      // never go through this function (see signInWithGoogle below).
      if (data.user && !data.user.email_confirmed_at) {
        await supabase.auth.signOut();
        return {
          error: new Error("Email not verified. Please verify your email first."),
        };
      }

      clearLoginAttempts(normalizedEmail);
      return { error: null, attemptsRemaining: MAX_LOGIN_ATTEMPTS };
    }

    const failedAttempts = attemptRecord.failedAttempts + 1;
    const lockedUntil = failedAttempts >= MAX_LOGIN_ATTEMPTS ? Date.now() + LOGIN_LOCKOUT_MS : null;
    writeLoginAttempts(normalizedEmail, { failedAttempts, lockedUntil });

    return {
      error: new Error(
        lockedUntil
          ? "Too many failed login attempts. Sign-in is temporarily locked for 15 minutes."
          : "Invalid email or password.",
      ),
      attemptsRemaining: Math.max(0, MAX_LOGIN_ATTEMPTS - failedAttempts),
      ...(lockedUntil ? { lockedUntil } : {}),
    };
  };

  const signUp = async (fullName: string, email: string, phone: string, password: string) => {
    const passwordError = validatePassword(password);
    if (passwordError) return { error: new Error(passwordError) };

    const normalizedPhone = normalizeIndianPhone(phone);
    if (!normalizedPhone)
      return {
        error: new Error("Enter a valid Indian mobile number starting with 6, 7, 8 or 9."),
      };

    const normalizedEmail = email.trim().toLowerCase();

    const { error } = await supabase.auth.signUp({
      email: normalizedEmail,
      password,
      options: {
        emailRedirectTo: `${window.location.origin}/dashboard`,
        data: { full_name: fullName.trim(), phone: normalizedPhone },
      },
    });
    return { error: error ? new Error(error.message) : null };
  };

  const signInWithGoogle = async () => {
    // Native Supabase OAuth (this previously went through Lovable's
    // hosted cloud-auth proxy package). Supabase's client has
    // detectSessionInUrl enabled by default (see
    // integrations/supabase/client.ts), so it redirects to Google, then
    // back to redirectTo below, and picks the resulting session up
    // automatically — the onAuthStateChange listener above then fires and
    // runs syncProfile, exactly as it does for email/password sign-in.
    // redirectTo is kept as the app origin to match the previous
    // redirect_uri: window.location.origin behavior.
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: window.location.origin,
      },
    });

    if (error) {
      return { error: new Error(error.message) };
    }

    return { error: null };
  };

  const signOut = async () => {
    const { error } = await supabase.auth.signOut();
    setPasswordRecovery(false);
    return { error: error ? new Error(error.message) : null };
  };

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      user: session?.user ?? null,
      profile,
      loading,
      signIn,
      signUp,
      signInWithGoogle,
      resetPassword: async (email) => {
        const normalizedEmail = email.trim().toLowerCase();
        if (!normalizedEmail) {
          return {
            error: new Error("Enter the email address linked to your account."),
          };
        }

        const { error } = await supabase.auth.resetPasswordForEmail(normalizedEmail, {
          redirectTo: `${window.location.origin}/auth?mode=reset`,
        });

        return {
          error: error
            ? new Error(
                "We couldn't send the reset email right now. Please check the address and try again.",
              )
            : null,
        };
      },
      updatePassword: async (password) => {
        const passwordError = validatePassword(password);
        if (passwordError) return { error: new Error(passwordError) };

        const { error } = await supabase.auth.updateUser({ password });
        if (!error) setPasswordRecovery(false);
        return { error: error ? new Error(error.message) : null };
      },
      passwordRecovery,
      signOut,
      getLoginAttemptStatus: (email) => {
        const record = readLoginAttempts(email);
        return {
          attemptsRemaining: Math.max(0, MAX_LOGIN_ATTEMPTS - record.failedAttempts),
          lockedUntil: record.lockedUntil,
        };
      },
      refreshProfile: async () => {
        if (session?.user) await syncProfile(session.user);
      },
    }),
    [loading, passwordRecovery, profile, session, syncProfile],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside AuthProvider");
  return context;
}
