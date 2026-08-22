import { Link, useRouterState } from "@tanstack/react-router";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Home, Menu, Moon, Share2, Sun, X } from "lucide-react";
import { Logo } from "@/components/ui";
import { NotificationBell } from "@/components/NotificationBell";
import { useAuth } from "@/context/AuthContext";

const SUPPORT_EMAIL = "campusmate.co.in@gmail.com";

function useTheme() {
  const [dark, setDark] = useState(false);

  useEffect(() => {
    // CampusMate always defaults to light mode, independent of the
    // browser/OS color-scheme preference. Dark mode is opt-in only, via the
    // toggle below, and once chosen is remembered in localStorage.
    const stored = window.localStorage.getItem("campusmate-theme");
    const nextDark = stored === "dark";
    document.documentElement.classList.toggle("dark", nextDark);
    setDark(nextDark);
  }, []);

  const toggleTheme = () => {
    const nextDark = !dark;
    document.documentElement.classList.toggle("dark", nextDark);
    window.localStorage.setItem("campusmate-theme", nextDark ? "dark" : "light");
    setDark(nextDark);
  };

  return { dark, toggleTheme };
}

function ThemeToggle({
  dark,
  onToggle,
  mobile = false,
}: {
  dark: boolean;
  onToggle: () => void;
  mobile?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={dark ? "Switch to light theme" : "Switch to dark theme"}
      title={dark ? "Switch to light theme" : "Switch to dark theme"}
      className={
        mobile
          ? "grid h-11 w-11 shrink-0 place-items-center rounded-full border border-[var(--cm-border)] bg-[var(--cm-bg-elevated)] text-[var(--cm-text)] shadow-[var(--cm-shadow)] transition-all hover:scale-[1.03]"
          : "grid h-10 w-10 shrink-0 place-items-center rounded-full border border-[var(--cm-border)] bg-[var(--cm-bg-elevated)] text-[var(--cm-text)] shadow-sm transition-all hover:scale-[1.03]"
      }
    >
      {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
    </button>
  );
}

function DashboardShortcut() {
  return (
    <Link
      to="/dashboard"
      aria-label="Go to dashboard"
      title="Dashboard"
      className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-[var(--cm-border)] bg-[var(--cm-bg-elevated)] text-[var(--cm-text)] shadow-[var(--cm-shadow)] transition-all hover:scale-[1.03]"
    >
      <Home className="h-4 w-4" />
    </Link>
  );
}

const links = [
  { to: "/", label: "Home" },
  { to: "/services", label: "Services" },
  { to: "/resources", label: "Resources" },
  { to: "/about", label: "About Us" },
] as const;

export function SiteHeader() {
  const { user, profile, signOut } = useAuth();
  const { dark, toggleTheme } = useTheme();
  const [open, setOpen] = useState(false);
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const headerRef = useRef<HTMLElement>(null);

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  // Matches the click-outside/Escape-to-close behaviour already used for
  // the notification popover — without it, tapping anywhere outside the
  // mobile menu (other than a link) or pressing Escape did nothing, which
  // is inconsistent and easy to get stuck in with one hand on mobile.
  useEffect(() => {
    if (!open) return;
    const onClickOutside = (event: MouseEvent) => {
      if (headerRef.current && !headerRef.current.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onClickOutside);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onClickOutside);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  // Prevent the page behind the mobile menu from scrolling while it's open.
  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [open]);

  return (
    <header
      ref={headerRef}
      className="fixed inset-x-0 top-0 z-50 px-3 pt-[max(0.75rem,env(safe-area-inset-top))] sm:px-8 sm:pt-5"
    >
      <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-4">
        <Link
          to="/"
          aria-label="CampusMate home"
          className="relative z-50 flex max-w-[62vw] shrink-0 items-center p-0 transition-opacity duration-300 hover:opacity-90 sm:max-w-none"
        >
          <Logo navbar />
        </Link>

        <nav className="hidden items-center gap-1 rounded-full border border-[var(--cm-border)] bg-[var(--glass-bg)] p-1.5 text-[15px] text-[var(--cm-text)] shadow-[0_8px_32px_rgba(0,0,0,0.12)] backdrop-blur-xl backdrop-saturate-150 md:flex">
          {links.map((link) => {
            const active = link.to === "/" ? pathname === "/" : pathname.startsWith(link.to);

            return (
              <Link
                key={link.to}
                to={link.to}
                className={`rounded-full px-4 py-2 transition-all duration-300 hover:bg-[var(--cm-surface-elevated)] hover:shadow-sm ${
                  active ? "bg-[var(--cm-surface-elevated)]" : ""
                }`}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>

        <div className="hidden items-center gap-2 md:flex">
          <ThemeToggle dark={dark} onToggle={toggleTheme} />
          {user && <NotificationBell />}
          {user ? (
            <>
              <Link
                to={"/dashboard"}
                className="rounded-full px-4 py-2 text-[15px] text-[var(--cm-text)] transition-all duration-300 hover:bg-[var(--cm-surface-elevated)]"
              >
                {profile?.full_name?.split(" ")[0] ?? "Account"}
              </Link>
              <button
                onClick={() => void signOut()}
                className="rounded-full bg-[var(--cm-deep)] px-5 py-2 text-[15px] text-white transition-all duration-300 hover:bg-[var(--cm-deep-hover)]"
              >
                Sign out
              </button>
            </>
          ) : (
            <>
              <Link
                to="/auth"
                search={{ mode: "login" }}
                className="rounded-full px-4 py-2 text-[15px] text-[var(--cm-text)] transition-all duration-300 hover:bg-[var(--cm-surface-elevated)]"
              >
                Log in
              </Link>
              <Link
                to="/auth"
                search={{ mode: "signup" }}
                className="rounded-full bg-[var(--cm-deep)] px-5 py-2 text-[15px] text-white transition-all duration-300 hover:bg-[var(--cm-deep-hover)]"
              >
                Sign Up
              </Link>
            </>
          )}
        </div>

        <div className="relative z-50 flex items-center gap-2 md:hidden">
          <ThemeToggle dark={dark} onToggle={toggleTheme} mobile />
          {user && <NotificationBell mobile />}
          {user && <DashboardShortcut />}
          <button
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[var(--cm-border)] bg-[var(--cm-bg-elevated)] text-[var(--cm-text)] shadow-sm backdrop-blur-md"
            onClick={() => setOpen((v) => !v)}
            aria-label={open ? "Close menu" : "Open menu"}
            aria-expanded={open}
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {open && (
        <div className="absolute inset-x-3 top-[calc(100%+0.65rem)] mx-auto max-h-[calc(100dvh-6rem)] max-w-[calc(100%-1.5rem)] overflow-y-auto rounded-[24px] border border-[var(--cm-border)] bg-[var(--cm-bg-elevated)]/98 p-3 shadow-[var(--cm-shadow)] backdrop-blur-xl md:hidden">
          <div className="flex flex-col gap-1">
            {links.map((link) => (
              <Link
                key={link.to}
                to={link.to}
                className="rounded-2xl px-5 py-3.5 text-[20px] tracking-tight text-[var(--cm-text)] transition-colors hover:bg-[var(--cm-surface)]"
              >
                {link.label}
              </Link>
            ))}

            <div className="my-2 h-px bg-[var(--cm-border)]" />

            {user ? (
              <Link
                to={"/dashboard"}
                className="rounded-2xl px-5 py-3.5 text-[20px] tracking-tight text-[var(--cm-text)]"
              >
                {profile?.role === "admin" ? "Admin workspace" : "My workspace"}
              </Link>
            ) : (
              <Link
                to="/auth"
                search={{ mode: "login" }}
                className="rounded-2xl px-5 py-3.5 text-[20px] tracking-tight text-[var(--cm-text)]"
              >
                Log in
              </Link>
            )}

            <a
              href={`mailto:${SUPPORT_EMAIL}`}
              className="rounded-2xl px-5 py-3.5 text-[18px] tracking-tight text-[var(--cm-text-muted)] underline underline-offset-4"
            >
              {SUPPORT_EMAIL}
            </a>

            {user ? (
              <button
                onClick={() => void signOut()}
                className="mt-2 rounded-full bg-[var(--cm-deep)] px-5 py-3.5 text-left text-[16px] font-medium text-white"
              >
                Sign out
              </button>
            ) : (
              <Link
                to="/auth"
                search={{ mode: "signup" }}
                className="mt-2 rounded-full bg-[var(--cm-deep)] px-5 py-3.5 text-[16px] font-medium text-white"
              >
                Sign Up →
              </Link>
            )}
          </div>
        </div>
      )}
    </header>
  );
}

export function SiteFooter() {
  const [shareLabel, setShareLabel] = useState("Share CampusMate");

  const shareWebsite = async () => {
    const url = window.location.origin;
    const title = "CampusMate — Your Academic Sidekick";
    const text =
      "Check out CampusMate — a student-first place for academic projects, assignments, reports, presentations and useful resources.";

    try {
      if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
        await navigator.share({ title, text, url });
        setShareLabel("Thanks for sharing");
        window.setTimeout(() => setShareLabel("Share CampusMate"), 1800);
        return;
      }

      if (typeof navigator !== "undefined" && navigator.clipboard) {
        await navigator.clipboard.writeText(`${text} ${url}`);
        setShareLabel("Link copied");
        window.setTimeout(() => setShareLabel("Share CampusMate"), 1800);
        return;
      }

      setShareLabel("Copy link");
    } catch (error) {
      // AbortError means the user intentionally closed the native share sheet.
      if (error instanceof DOMException && error.name === "AbortError") return;
      setShareLabel("Copy link");
    }
  };

  return (
    <footer className="border-t border-hairline bg-surface">
      <div className="mx-auto grid max-w-6xl gap-10 px-5 py-14 sm:px-8 md:grid-cols-[1.4fr_1fr_1fr]">
        <div className="min-w-0">
          <Link to="/" aria-label="CampusMate home" className="inline-flex max-w-full">
            <Logo />
          </Link>
          <p className="mt-5 max-w-xs text-sm leading-7 text-muted-foreground">
            Academic support, project assistance and useful resources — handled with care by the
            Support Team.
          </p>
        </div>

        <div>
          <p className="eyebrow">Explore</p>
          <div className="mt-5 flex flex-col gap-3 text-sm">
            <Link
              to="/services"
              className="text-muted-foreground transition-colors hover:text-foreground"
            >
              Services
            </Link>
            <Link
              to="/resources"
              className="text-muted-foreground transition-colors hover:text-foreground"
            >
              Resource library
            </Link>
            <Link
              to="/about"
              className="text-muted-foreground transition-colors hover:text-foreground"
            >
              About us
            </Link>
            <Link
              to="/dashboard"
              className="text-muted-foreground transition-colors hover:text-foreground"
            >
              My workspace
            </Link>
          </div>
        </div>

        <div>
          <p className="eyebrow">Stay connected</p>
          <div className="mt-5 flex flex-col items-start gap-3 text-sm">
            <button
              type="button"
              onClick={() => void shareWebsite()}
              className="inline-flex max-w-full items-center gap-2 rounded-full border border-hairline bg-background px-4 py-2.5 text-left text-muted-foreground transition-colors hover:bg-foreground hover:text-background"
            >
              <Share2 className="h-4 w-4 shrink-0" />
              <span className="truncate">{shareLabel}</span>
            </button>
            <a
              href={`mailto:${SUPPORT_EMAIL}`}
              className="max-w-full truncate text-muted-foreground underline underline-offset-4 transition-colors hover:text-foreground"
            >
              {SUPPORT_EMAIL}
            </a>
            <span className="text-ink-faint">© {new Date().getFullYear()} CampusMate</span>
          </div>
        </div>
      </div>
    </footer>
  );
}

export function AppShell({
  children,
  flushTop = false,
}: {
  children: ReactNode;
  flushTop?: boolean;
}) {
  return (
    <div className="campusmate-theme-transition flex min-h-screen flex-col bg-background">
      <SiteHeader />
      <main className={`min-w-0 flex-1 ${flushTop ? "" : "pt-[82px] sm:pt-[92px]"}`}>
        {children}
      </main>
      <SiteFooter />
    </div>
  );
}
