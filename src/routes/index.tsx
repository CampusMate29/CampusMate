import { createFileRoute, useNavigate } from "@tanstack/react-router";
import {
  ArrowRight,
  BookOpen,
  ClipboardList,
  FileText,
  Laptop,
  Presentation,
  Search,
  ShieldCheck,
  UsersRound,
  Clock3,
  LockKeyhole,
} from "lucide-react";
import { Hero } from "@/components/Hero";
import { AppShell } from "@/components/AppShell";
import { useAuth } from "@/context/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { formatCurrency } from "@/lib/constants";
import type { Service } from "@/lib/types";
import { useEffect, useRef, useState, type ReactNode } from "react";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      {
        title: "CampusMate — Your Academic Sidekick | Projects, Assignments & Resources",
      },
      {
        name: "description",
        content:
          "CampusMate gives students one place for academic projects, assignments, reports, presentations and useful study resources.",
      },
      { name: "robots", content: "index, follow, max-image-preview:large" },
      { property: "og:title", content: "CampusMate — Your Academic Sidekick" },
      {
        property: "og:description",
        content:
          "Academic projects, assignments, reports and resources in one student-first workspace.",
      },
      { property: "og:type", content: "website" },
      { property: "og:image", content: "/campusmate-logo.png" },
      {
        property: "og:image:alt",
        content: "CampusMate — Your Academic Sidekick",
      },
    ],
  }),
  component: HomePage,
});

const trustItems = [
  {
    icon: ShieldCheck,
    title: "Trusted by Students",
    text: "Across colleges",
  },
  {
    icon: UsersRound,
    title: "Quality You Can Count On",
    text: "Verified experts",
  },
  {
    icon: Clock3,
    title: "On-Time Delivery",
    text: "Every deadline matters",
  },
  {
    icon: LockKeyhole,
    title: "Secure & Confidential",
    text: "Your data is safe",
  },
];

const popularServiceIcons = [Laptop, FileText, Presentation, ClipboardList, Laptop, FileText];

const steps = [
  [
    "01",
    "Tell us what you need",
    "Choose a service and share your subject, requirements, files and deadline.",
  ],
  [
    "02",
    "Submit your request",
    "Our Support Team reviews submission, clarifies anything important and check for advance.",
  ],
  [
    "03",
    "We get to work",
    "Follow the request status and keep the conversation and files in one place.",
  ],
  [
    "04",
    "Receive your work",
    "Access completed deliverables and keep a record of the request in your workspace.",
  ],
] as const;

function Reveal({ children, delay = 0 }: { children: ReactNode; delay?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.12 },
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      className={visible ? "fade-up" : "opacity-0 translate-y-4"}
      style={{ animationDelay: `${delay}ms` }}
    >
      {children}
    </div>
  );
}

function HomePage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [services, setServices] = useState<Service[]>([]);

  useEffect(() => {
    void supabase
      .from("services")
      .select("*")
      .eq("is_active", true)
      .order("sort_order")
      .limit(12)
      .then(({ data }) => setServices((data as Service[] | null) ?? []));
  }, []);

  const popularRequests = services.slice(0, 6).map((service, index) => ({
    name: service.name,
    icon: popularServiceIcons[index] ?? FileText,
    price: service.base_price,
    id: service.id,
  }));

  return (
    <AppShell flushTop>
      <Hero
        isAuthenticated={!!user}
        onNavigate={(view) => void navigate({ to: view === "home" ? "/" : `/${view}` })}
        onAuth={(mode) => void navigate({ to: "/auth", search: { mode } })}
      />

      {/* Trust bar */}
      <section className="relative z-[2] -mt-12 px-5 sm:px-8">
        <div className="trust-grid mx-auto grid max-w-6xl overflow-hidden rounded-[24px] border border-[var(--cm-border)] bg-[var(--cm-bg-elevated)]/95 shadow-[0_18px_50px_rgba(75,58,40,0.12)] backdrop-blur-xl sm:grid-cols-2 lg:grid-cols-4">
          {trustItems.map((item, index) => {
            const Icon = item.icon;
            return (
              <Reveal key={item.title} delay={index * 80}>
                <div
                  className={`trust-item flex min-h-[104px] items-center gap-4 px-5 py-5 sm:px-6 ${
                    index === 0
                      ? ""
                      : index === 1
                        ? "border-t border-[var(--cm-border)] sm:border-l sm:border-t-0"
                        : index === 2
                          ? "border-t border-[var(--cm-border)] sm:border-t lg:border-l lg:border-t-0"
                          : "border-t border-[var(--cm-border)] sm:border-l sm:border-t lg:border-t-0"
                  }`}
                >
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-[var(--cm-gold)]/45 bg-[var(--cm-surface-elevated)] text-[var(--cm-gold)]">
                    <Icon className="h-5 w-5" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-[14px] font-medium leading-5 text-[var(--cm-text)]">
                      {item.title}
                    </span>
                    <span className="mt-0.5 block text-[12px] leading-5 text-[var(--cm-text-muted)]">
                      {item.text}
                    </span>
                  </span>
                </div>
              </Reveal>
            );
          })}
        </div>
      </section>

      {/* Full-width student services + workflow section */}
      <section className="relative z-[1] mt-12 overflow-hidden border-y border-[var(--cm-border)] bg-[var(--cm-surface)]">
        <div className="mx-auto max-w-[1440px] px-4 py-14 sm:px-8 sm:py-20 lg:px-12">
          <Reveal>
            <div className="how-it-works-intro flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
              <div>
                <p className="eyebrow text-[var(--cm-gold)]">Popular services</p>
                <h2 className="display-md mt-3 max-w-2xl text-[var(--cm-text)]">
                  What can we help you with?
                </h2>
                <p className="mt-3 max-w-xl text-sm leading-6 text-[var(--cm-text-muted)]">
                  Start with a common request or browse everything available for your college work.
                </p>
              </div>
              <button
                onClick={() => void navigate({ to: "/services" })}
                className="inline-flex shrink-0 items-center gap-2 text-[13px] font-medium text-[var(--cm-text-secondary)] transition-colors hover:text-[var(--cm-text)]"
              >
                View all services <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </Reveal>

          <div className="popular-services-row mt-7 flex gap-3 overflow-x-auto pb-2 sm:mt-8 sm:grid sm:grid-cols-2 sm:overflow-visible md:grid-cols-3 xl:grid-cols-6">
            {popularRequests.map((item, index) => {
              const Icon = item.icon;
              const accents = [
                "bg-[#eef0ff] text-[#4c58a7]",
                "bg-[#edf7f0] text-[#2f8760]",
                "bg-[#fff0e8] text-[#d66a25]",
                "bg-[#fff7df] text-[#bd8a14]",
                "bg-[#f1edff] text-[#7655b8]",
                "bg-[#eaf5f4] text-[#397e7b]",
              ];

              return (
                <Reveal key={`${item.name}-${index}`} delay={index * 70}>
                  <article className="popular-service-card group flex h-[148px] min-w-[138px] shrink-0 flex-col rounded-[18px] sm:min-w-0 sm:shrink border border-[var(--cm-border)] bg-[var(--cm-bg-elevated)] p-3.5 shadow-[0_7px_24px_rgba(74,58,42,0.045)] transition-all duration-400 hover:-translate-y-1 hover:shadow-[0_15px_32px_rgba(74,58,42,0.09)] sm:h-[184px] sm:p-5">
                    <span
                      className={`grid h-10 w-10 place-items-center rounded-full ${accents[index]}`}
                    >
                      <Icon className="h-4 w-4" />
                    </span>

                    <h3 className="mt-3 line-clamp-2 text-[12px] font-medium leading-4 text-[var(--cm-text)] sm:mt-4 sm:text-[14px] sm:leading-5">
                      {item.name}
                    </h3>

                    <div className="mt-auto flex items-end justify-between gap-2 pt-3">
                      <div>
                        <p className="text-[8px] uppercase tracking-[0.11em] text-[var(--cm-text-faint)] sm:text-[9px] sm:tracking-[0.13em]">
                          Starting from
                        </p>
                        <p className="mt-0.5 text-[14px] font-medium text-[var(--cm-text)]">
                          {formatCurrency(item.price)}
                        </p>
                      </div>
                      <button
                        aria-label={`Request ${item.name}`}
                        onClick={() => {
                          if (item.id) {
                            void navigate({
                              to: "/request",
                              search: { service: item.id },
                            });
                          } else {
                            void navigate({ to: "/services" });
                          }
                        }}
                        className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-[var(--cm-border)] bg-[var(--cm-bg-elevated)] text-[var(--cm-text-secondary)] transition-all duration-300 group-hover:bg-[var(--cm-deep)] group-hover:text-white"
                      >
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </article>
                </Reveal>
              );
            })}
          </div>

          <div id="how-it-works" className="scroll-mt-24 pt-20 sm:pt-24">
            <Reveal>
              <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
                <div>
                  <p className="eyebrow text-[var(--cm-gold)]">How it works</p>
                  <h2 className="display-md mt-3 max-w-2xl text-[var(--cm-text)]">
                    A clear path from brief to delivery.
                  </h2>
                  <p className="mt-3 max-w-xl text-sm leading-6 text-[var(--cm-text-muted)]">
                    No complicated marketplace. Just a simple student-first workflow.
                  </p>
                </div>
                <button
                  onClick={() => void navigate({ to: "/about" })}
                  className="inline-flex shrink-0 items-center gap-2 text-[13px] font-medium text-[var(--cm-text-secondary)] transition-colors hover:text-[var(--cm-text)]"
                >
                  See how it works <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </Reveal>

            <div className="how-it-works-grid relative mt-10 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
              <div className="pointer-events-none absolute left-[12.5%] right-[12.5%] top-5 hidden h-px overflow-hidden bg-[var(--cm-border-strong)] lg:block">
                <div className="how-it-works-line h-full w-full bg-[var(--cm-gold)]/55" />
              </div>

              {steps.map(([number, title, text], index) => (
                <Reveal key={number} delay={index * 130}>
                  <article className="how-it-works-step relative">
                    <div className="relative z-10 grid h-10 w-10 place-items-center rounded-full border border-[var(--cm-border-strong)] bg-[var(--cm-surface)] text-[11px] font-medium text-[var(--cm-text)] shadow-[0_0_0_7px_var(--cm-surface)] transition-transform duration-500 hover:scale-105">
                      {number}
                    </div>
                    <div className="mt-6 max-w-[260px]">
                      <h3 className="text-[15px] font-medium leading-5 text-[var(--cm-text)]">
                        {title}
                      </h3>
                      <p className="mt-2 text-[12px] leading-6 text-[var(--cm-text-muted)]">
                        {text}
                      </p>
                    </div>
                  </article>
                </Reveal>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Explore resources */}
      <section className="relative z-[2] border-b border-[var(--cm-border)] bg-[var(--cm-bg-elevated)]">
        <div className="mx-auto max-w-6xl px-5 py-16 sm:px-8 sm:py-20">
          <Reveal>
            <div className="grid gap-8 rounded-[28px] border border-[var(--cm-border)] bg-[var(--cm-surface)] p-7 sm:p-10 lg:grid-cols-[1fr_auto] lg:items-center">
              <div>
                <div className="flex items-center gap-3">
                  <span className="grid h-11 w-11 place-items-center rounded-[13px] bg-[var(--cm-surface-elevated)] text-[var(--cm-gold)]">
                    <BookOpen className="h-5 w-5" />
                  </span>
                  <p className="eyebrow">Resource library</p>
                </div>
                <h2 className="display-md mt-5 max-w-2xl text-[var(--cm-text)]">
                  Need notes, PYQs or a template before your next deadline?
                </h2>
                <p className="mt-4 max-w-xl text-sm leading-7 text-[var(--cm-text-muted)]">
                  Browse useful academic resources by university, course, semester and subject.
                </p>
              </div>

              <button
                onClick={() => void navigate({ to: "/resources" })}
                className="inline-flex items-center justify-center gap-2 rounded-[13px] bg-[var(--cm-deep)] px-6 py-3.5 text-[14px] font-medium text-white transition-all duration-300 hover:-translate-y-0.5 hover:bg-[var(--cm-deep-hover)]"
              >
                Explore Resources <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </Reveal>
        </div>
      </section>

      {/* Your next step */}
      <section className="relative z-[2] bg-[var(--cm-deep)] text-white">
        <div className="mx-auto max-w-6xl px-5 py-20 sm:px-8 sm:py-24">
          <div className="grid gap-10 lg:grid-cols-[1fr_auto] lg:items-end">
            <Reveal>
              <p className="eyebrow text-white/45">Your next step</p>
              <h2 className="display-lg mt-6 max-w-3xl text-white">
                Have college work on your list? Start with the part you need help with.
              </h2>
              <p className="mt-5 max-w-xl text-sm leading-7 text-white/55">
                Pick a service, share the brief and let the Support Team come back with the scope,
                price and next step.
              </p>
            </Reveal>

            <Reveal delay={120}>
              <div className="flex flex-col gap-3 lg:min-w-[220px]">
                <button
                  onClick={() => void navigate({ to: "/auth", search: { mode: "signup" } })}
                  className="inline-flex items-center justify-center gap-2 rounded-[13px] bg-[var(--cm-bg-elevated)] px-6 py-3.5 text-[14px] font-medium text-[var(--cm-text)] transition-all duration-300 hover:-translate-y-0.5 hover:bg-[var(--cm-surface)]"
                >
                  Continue <ArrowRight className="h-4 w-4" />
                </button>
                <button
                  onClick={() => void navigate({ to: "/services" })}
                  className="inline-flex items-center justify-center gap-2 rounded-[13px] border border-white/15 px-6 py-3.5 text-[14px] text-white/70 transition-colors hover:bg-[var(--cm-bg-elevated)]/10 hover:text-white"
                >
                  Browse services <Search className="h-4 w-4" />
                </button>
              </div>
            </Reveal>
          </div>
        </div>
      </section>
    </AppShell>
  );
}
