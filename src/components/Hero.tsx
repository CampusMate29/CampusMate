import { useEffect, useRef, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import {
  ArrowRight,
  BookOpen,
  ClipboardList,
  FolderOpen,
  LayoutGrid,
  ListChecks,
  Monitor,
  Play,
} from "lucide-react";

const HERO_FRAME_COUNT = 49;
const HERO_FRAME_PATH = "/hero-frames/campusmate_";
const HERO_FRAME_EXT = ".webp";

function getHeroFrameUrl(index: number) {
  const safeIndex = Math.min(Math.max(Math.round(index), 0), HERO_FRAME_COUNT - 1);
  return `${HERO_FRAME_PATH}${String(safeIndex).padStart(3, "0")}${HERO_FRAME_EXT}`;
}

const CATEGORIES = [
  {
    id: "projects",
    label: "Academic Projects",
    description: "Projects, development work and final-year builds",
    icon: Monitor,
    services: [
      "Minor Project",
      "Major Project",
      "Final Year Project",
      "Web Development Project",
      "App Development Project",
      "Python Project",
      "Java Project",
      "C / C++ Project",
      "Data / Database Project",
      "IoT Project",
      "Other Project",
    ],
  },
  {
    id: "support",
    label: "Academic Support",
    description: "Assignments, reports, presentations and more",
    icon: ClipboardList,
    services: [
      "Assignment Assistance",
      "Project Documentation",
      "Research Assistance",
      "PPT / Presentation",
      "Viva Preparation",
      "Project Report",
      "Lab / Practical Assistance",
      "Study Notes",
      "Revision Material",
    ],
  },
  {
    id: "resources",
    label: "Digital Resources",
    description: "Notes, previous-year papers, templates and guides",
    icon: FolderOpen,
    services: [
      "Subject Notes",
      "Previous-Year Papers",
      "Question Banks",
      "Project Templates",
      "Documentation Templates",
      "Presentation Templates",
      "Study Guides",
    ],
  },
] as const;

type Category = (typeof CATEGORIES)[number];

function useInteractiveHeroFrames() {
  const imageRef = useRef<HTMLImageElement>(null);
  const [needsMotionPermission, setNeedsMotionPermission] = useState(false);
  const [motionEnabled, setMotionEnabled] = useState(false);
  const motionEnabledRef = useRef(false);

  useEffect(() => {
    const image = imageRef.current;
    if (!image) return;

    let raf = 0;
    let currentFrame = 0;
    let targetFrame = 0;
    let lastRenderedFrame = 0;
    let active = true;
    let motionAttached = false;
    let baselineGamma: number | null = null;

    const cache = new Map<number, HTMLImageElement>();

    const preloadFrame = (index: number) => {
      if (cache.has(index)) return;

      const frame = new Image();
      frame.decoding = "async";
      frame.src = getHeroFrameUrl(index);
      cache.set(index, frame);

      if (typeof frame.decode === "function") {
        void frame.decode().catch(() => undefined);
      }
    };

    const isCoarsePointer = window.matchMedia("(pointer: coarse)").matches;

    // Load the visible frame first. Mobile gets a deliberately smaller initial
    // burst so opening the homepage does not compete with the rest of the UI.
    preloadFrame(0);
    image.src = getHeroFrameUrl(0);

    let preloadIndex = 1;
    const preloadBatch = () => {
      if (!active) return;

      const batchSize = isCoarsePointer ? 2 : 6;
      const batchEnd = Math.min(preloadIndex + batchSize, HERO_FRAME_COUNT);
      for (; preloadIndex < batchEnd; preloadIndex += 1) preloadFrame(preloadIndex);

      if (preloadIndex < HERO_FRAME_COUNT) {
        window.setTimeout(preloadBatch, isCoarsePointer ? 220 : 70);
      }
    };

    // Start warming immediately on desktop; give mobile the first paint before
    // beginning the remaining frame downloads.
    window.setTimeout(preloadBatch, isCoarsePointer ? 350 : 0);

    const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);

    const schedule = () => {
      if (!raf) raf = window.requestAnimationFrame(render);
    };

    function render() {
      if (!active || !image) return;

      const delta = targetFrame - currentFrame;
      currentFrame += delta * 0.22;

      const nextFrame = Math.round(currentFrame);
      if (nextFrame !== lastRenderedFrame) {
        const cached = cache.get(nextFrame);
        if (cached?.complete && cached.naturalWidth > 0) {
          image.src = cached.src;
          lastRenderedFrame = nextFrame;
        }
      }

      if (Math.abs(delta) > 0.015) {
        raf = window.requestAnimationFrame(render);
      } else {
        currentFrame = targetFrame;
        raf = 0;
      }
    }

    const setTargetFromPointer = (clientX: number) => {
      const normalized = clamp(clientX / Math.max(window.innerWidth, 1), 0, 1);
      targetFrame = normalized * (HERO_FRAME_COUNT - 1);
      schedule();
    };

    const onPointerMove = (event: PointerEvent) => {
      // Desktop cursor control. On touch devices, gyro is preferred; if
      // motion access is unavailable, direct touch dragging remains a fallback.
      if (event.pointerType === "touch" && motionEnabledRef.current) return;
      setTargetFromPointer(event.clientX);
    };

    const onOrientation = (event: DeviceOrientationEvent) => {
      if (event.gamma == null) return;

      // Calibrate the phone's starting position as the neutral point. This
      // makes the interaction feel natural regardless of how the phone is held.
      if (baselineGamma === null) baselineGamma = event.gamma;

      const relativeGamma = event.gamma - baselineGamma;
      const normalized = clamp(relativeGamma / 35, -1, 1);
      targetFrame = ((normalized + 1) / 2) * (HERO_FRAME_COUNT - 1);
      schedule();
    };

    const orientationConstructor = window.DeviceOrientationEvent;
    const requestPermission =
      orientationConstructor &&
      typeof (
        orientationConstructor as typeof DeviceOrientationEvent & {
          requestPermission?: () => Promise<"granted" | "denied">;
        }
      ).requestPermission === "function"
        ? (
            orientationConstructor as typeof DeviceOrientationEvent & {
              requestPermission: () => Promise<"granted" | "denied">;
            }
          ).requestPermission.bind(orientationConstructor)
        : undefined;

    if (isCoarsePointer && orientationConstructor && typeof requestPermission === "function") {
      setNeedsMotionPermission(true);
    } else if (isCoarsePointer && orientationConstructor) {
      window.addEventListener("deviceorientation", onOrientation, {
        passive: true,
      });
      motionAttached = true;
      motionEnabledRef.current = true;
      setMotionEnabled(true);
    }

    window.addEventListener("pointermove", onPointerMove, { passive: true });

    const attachMotion = () => {
      if (motionAttached || !orientationConstructor) return;

      window.addEventListener("deviceorientation", onOrientation, {
        passive: true,
      });
      motionAttached = true;
      baselineGamma = null;
      setNeedsMotionPermission(false);
      motionEnabledRef.current = true;
      setMotionEnabled(true);
    };

    const requestMotionAccess = async () => {
      if (!requestPermission) {
        attachMotion();
        return;
      }

      try {
        const permission = await requestPermission();
        if (permission === "granted") {
          attachMotion();
        } else {
          setNeedsMotionPermission(false);
        }
      } catch {
        setNeedsMotionPermission(false);
      }
    };

    // Store the request function on the element so the returned callback can
    // remain stable without rebuilding the animation loop.
    (
      image as HTMLImageElement & {
        __requestMotionAccess?: () => Promise<void>;
      }
    ).__requestMotionAccess = requestMotionAccess;

    return () => {
      active = false;
      window.removeEventListener("pointermove", onPointerMove);
      if (motionAttached) window.removeEventListener("deviceorientation", onOrientation);
      if (raf) window.cancelAnimationFrame(raf);
      cache.clear();
      delete (
        image as HTMLImageElement & {
          __requestMotionAccess?: () => Promise<void>;
        }
      ).__requestMotionAccess;
    };
  }, []);

  const enableMotion = async () => {
    const image = imageRef.current as
      | (HTMLImageElement & {
          __requestMotionAccess?: () => Promise<void>;
        })
      | null;

    if (image?.__requestMotionAccess) {
      await image.__requestMotionAccess();
    }
  };

  return { imageRef, needsMotionPermission, motionEnabled, enableMotion };
}
function useTypingText(text: string, typeSpeed = 62, deleteSpeed = 38) {
  const [value, setValue] = useState("");

  useEffect(() => {
    let index = 0;
    let deleting = false;
    let timer: number | undefined;
    let cancelled = false;

    if (window.matchMedia("(max-width: 767px)").matches) {
      setValue("");
      return () => {
        cancelled = true;
      };
    }

    const tick = () => {
      if (cancelled) return;

      if (!deleting) {
        index += 1;
        setValue(text.slice(0, index));

        if (index >= text.length) {
          deleting = true;
          timer = window.setTimeout(tick, 1800);
          return;
        }

        timer = window.setTimeout(tick, typeSpeed);
        return;
      }

      index -= 1;
      setValue(text.slice(0, index));

      if (index <= 0) {
        deleting = false;
        timer = window.setTimeout(tick, 500);
        return;
      }

      timer = window.setTimeout(tick, deleteSpeed);
    };

    setValue("");
    timer = window.setTimeout(tick, 700);

    return () => {
      cancelled = true;
      if (timer) window.clearTimeout(timer);
    };
  }, [text, typeSpeed, deleteSpeed]);

  return value;
}

function ChevronDown({ open }: { open: boolean }) {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 20 20"
      fill="none"
      aria-hidden="true"
      className={`shrink-0 transition-transform duration-300 ${open ? "rotate-180" : ""}`}
    >
      <path
        d="M5 7.5L10 12.5L15 7.5"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function Hero({
  onNavigate,
  onAuth,
  isAuthenticated,
}: {
  onNavigate: (v: "home" | "services" | "resources" | "dashboard" | "about") => void;
  onAuth: (m: "login" | "signup") => void;
  isAuthenticated: boolean;
}) {
  const {
    imageRef: heroFrameRef,
    needsMotionPermission,
    motionEnabled,
    enableMotion,
  } = useInteractiveHeroFrames();
  const typedMessage = useTypingText("Good work starts with the right approach.");

  const [categoryOpen, setCategoryOpen] = useState(false);
  const [serviceOpen, setServiceOpen] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<Category | null>(null);
  const [selectedService, setSelectedService] = useState<string | null>(null);
  const routerNavigate = useNavigate();

  const selectCategory = (category: Category) => {
    setSelectedCategory(category);
    setSelectedService(null);
    setCategoryOpen(false);
    window.setTimeout(() => setServiceOpen(true), 120);
  };

  const handleContinue = () => {
    if (!selectedCategory) {
      setCategoryOpen(true);
      return;
    }

    // Digital Resources is a browse experience, not a paid request — send the
    // user straight to the resource library with their pick pre-filtered
    // instead of into request creation.
    if (selectedCategory.id === "resources") {
      void routerNavigate({
        to: "/resources",
        search: selectedService ? { type: selectedService } : {},
      });
      return;
    }

    if (!isAuthenticated) {
      onAuth("signup");
      return;
    }

    onNavigate("services");
  };

  const scrollToHowItWorks = () =>
    document.getElementById("how-it-works")?.scrollIntoView({ behavior: "smooth" });

  const dropdownOpen = categoryOpen || serviceOpen;
  const SelectedIcon = selectedCategory?.icon ?? LayoutGrid;

  return (
    <section className="relative min-h-[780px] overflow-visible bg-[var(--cm-hero)] sm:min-h-screen">
      {/*
        CampusMate hero motion is frame-based now. These are real frames from
        the original source animation, so there is no video seeking/decoding
        during pointer movement. The image itself never causes a React render.
      */}
      <img
        ref={heroFrameRef}
        src={getHeroFrameUrl(0)}
        alt=""
        aria-hidden="true"
        draggable={false}
        decoding="async"
        fetchPriority="high"
        className="hero-frame pointer-events-none absolute inset-0 h-full w-full select-none object-cover object-[76%_center] sm:object-[70%_center]"
        style={{
          filter: "sepia(0.08) saturate(0.82) contrast(0.97) brightness(1.03)",
        }}
      />

      {/* Desktop keeps the clean hero image treatment. Mobile gets a left-to-right readability veil so the mascot remains visible without competing with the content. */}
      <div className="pointer-events-none absolute inset-0 bg-[var(--cm-hero)]/[0.06] mix-blend-color" />
      <div className="hero-readability-light hero-readability-medium pointer-events-none absolute inset-0" />

      {/* Handwritten-style message stays beside the person's head and loops continuously. */}
      <div className="hero-typing-note pointer-events-none absolute right-4 top-[620px] z-[12] w-[112px] sm:right-[4%] sm:top-[32%] sm:w-[170px] md:right-[6%] md:top-[43%] md:w-[190px] lg:right-[6%] lg:top-[43%] xl:right-[7%] xl:w-[215px]">
        <p
          className="min-h-[4.2em] text-[21px] leading-[1.18] text-[var(--cm-text)] sm:text-[23px] lg:text-[25px]"
          style={{
            fontFamily: '"Bradley Hand", "Segoe Print", "Comic Sans MS", cursive',
            letterSpacing: "-0.025em",
          }}
        >
          {typedMessage}
          <span className="type-cursor" aria-hidden="true" />
        </p>
        <span className="mt-2 block h-[2px] w-16 -rotate-[3deg] rounded-full bg-[var(--cm-gold)]/55 sm:mt-3 sm:w-20" />
      </div>

      {needsMotionPermission && (
        <button
          type="button"
          onClick={() => void enableMotion()}
          className="absolute bottom-4 right-4 z-[25] rounded-full border border-[var(--cm-border)] bg-[var(--cm-bg-elevated)]/90 px-4 py-2 text-[11px] font-medium text-[var(--cm-text-secondary)] shadow-[0_10px_30px_rgba(72,55,36,0.12)] backdrop-blur-md md:hidden"
        >
          Tilt your phone to look around
        </button>
      )}

      {motionEnabled && (
        <span className="sr-only" aria-live="polite">
          CampusMate is responding to device tilt.
        </span>
      )}

      {dropdownOpen && (
        <button
          type="button"
          aria-label="Close selector"
          className="absolute inset-0 z-20 cursor-default bg-black/[0.015]"
          onClick={() => {
            setCategoryOpen(false);
            setServiceOpen(false);
          }}
        />
      )}

      <div className="relative z-30 flex min-h-[820px] items-start px-5 pb-16 pt-[145px] sm:min-h-screen sm:px-10 sm:pb-20 sm:pt-[128px] md:items-center md:px-16 md:pb-24 md:pt-20">
        <div className="relative z-40 w-full max-w-[600px]">
          <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-[var(--cm-border)] bg-[var(--cm-bg-elevated)]/80 px-3 py-1.5 text-[10px] font-medium text-[var(--cm-text)] shadow-[0_8px_25px_rgba(85,68,48,0.08)] backdrop-blur-md sm:px-3.5 sm:py-2 sm:text-[12px]">
            <span className="text-[var(--cm-gold)]">✦</span>
            Your Academic Sidekick
          </div>

          <h1 className="max-w-[360px] text-[2.8rem] leading-[0.92] text-[var(--cm-text)] sm:max-w-none sm:text-[5rem] sm:leading-[0.9]">
            <span className="block whitespace-nowrap">Your college work.</span>

            <span
              className="
      block
      bg-gradient-to-r
      from-[#9B6A38]
      via-[#C18A4D]
      to-[#E3BD84]
      bg-clip-text
      text-transparent
    "
            >
              Sorted.
            </span>
          </h1>

          <p className="mt-5 max-w-[335px] text-[15px] leading-6 text-[var(--cm-text-secondary)] sm:mt-6 sm:max-w-[500px] sm:text-[17px] sm:leading-7">
            Projects, assignments, reports, presentations and academic resources — all in one place.
          </p>

          <p className="hero-mobile-question mt-7 text-[13px] font-medium text-[var(--cm-text)] sm:mt-7 sm:text-[15px]">
            What are you working on?
          </p>

          <div className="hero-mobile-category relative mt-4 max-w-[550px]">
            <button
              type="button"
              onClick={() => {
                setCategoryOpen((value) => !value);
                setServiceOpen(false);
              }}
              aria-haspopup="listbox"
              aria-expanded={categoryOpen}
              className="flex w-full items-center justify-between rounded-[16px] border border-[var(--cm-border)] bg-[var(--cm-bg-elevated)]/92 px-3.5 py-3 text-left text-[var(--cm-text)] shadow-[0_14px_40px_rgba(72,55,36,0.10)] backdrop-blur-xl transition-all duration-300 hover:bg-[var(--cm-bg-elevated)] focus:outline-none focus:ring-2 focus:ring-[var(--cm-gold)]/20 sm:rounded-[18px] sm:px-4 sm:py-3.5"
            >
              <div className="flex min-w-0 items-center gap-3">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[11px] bg-[var(--cm-surface-elevated)] text-[var(--cm-gold)] sm:h-10 sm:w-10 sm:rounded-[12px]">
                  <SelectedIcon className="h-5 w-5" />
                </span>

                <div className="min-w-0">
                  <p className="text-[15px] font-medium sm:text-[16px]">
                    {selectedCategory?.label ?? "Select a category"}
                  </p>
                  {selectedCategory && (
                    <p className="mt-0.5 truncate text-[12px] text-[var(--cm-text-muted)]">
                      {selectedCategory.description}
                    </p>
                  )}
                </div>
              </div>

              <ChevronDown open={categoryOpen} />
            </button>

            <div
              className={`absolute left-0 right-0 top-[calc(100%+8px)] z-[60] overflow-hidden rounded-[20px] border border-[var(--cm-border)] bg-[var(--cm-bg-elevated)]/98 p-2 shadow-[0_25px_70px_rgba(63,48,33,0.18)] backdrop-blur-2xl transition-all duration-200 ${
                categoryOpen
                  ? "pointer-events-auto translate-y-0 opacity-100"
                  : "pointer-events-none -translate-y-2 opacity-0"
              }`}
            >
              {CATEGORIES.map((category) => {
                const Icon = category.icon;

                return (
                  <button
                    key={category.id}
                    type="button"
                    onClick={() => selectCategory(category)}
                    className={`group flex w-full items-center gap-3 rounded-[15px] px-3.5 py-3 text-left transition-colors hover:bg-[var(--cm-surface)] ${
                      selectedCategory?.id === category.id ? "bg-[var(--cm-surface)]" : ""
                    }`}
                  >
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[10px] bg-[var(--cm-surface)] text-[var(--cm-gold)]">
                      <Icon className="h-4 w-4" />
                    </span>

                    <span className="min-w-0 flex-1">
                      <span className="block text-[14px] font-medium text-[var(--cm-text)]">
                        {category.label}
                      </span>
                      <span className="mt-0.5 block text-[12px] leading-5 text-[var(--cm-text-muted)]">
                        {category.description}
                      </span>
                    </span>

                    <span className="text-[var(--cm-gold)] transition-transform duration-200 group-hover:translate-x-1">
                      →
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {selectedCategory && (
            <div className="hero-mobile-service relative mt-3 max-w-[550px]">
              <button
                type="button"
                onClick={() => {
                  setServiceOpen((value) => !value);
                  setCategoryOpen(false);
                }}
                className="flex w-full items-center justify-between rounded-[16px] border border-[var(--cm-border)] bg-[var(--cm-bg-elevated)]/82 px-4 py-3 text-left text-[var(--cm-text-secondary)] backdrop-blur-xl transition-all duration-300 hover:bg-[var(--cm-bg-elevated)]/90 sm:rounded-[18px] sm:px-5 sm:py-3.5"
              >
                <span className="flex items-center gap-2 text-[14px]">
                  <ListChecks className="h-4 w-4 text-[var(--cm-gold)]" />
                  {selectedService ?? "Choose a specific service"}
                </span>
                <ChevronDown open={serviceOpen} />
              </button>

              <div
                className={`absolute left-0 right-0 top-[calc(100%+7px)] z-[70] max-h-[280px] overflow-y-auto rounded-[20px] border border-[var(--cm-border)] bg-[var(--cm-bg-elevated)]/98 p-2 shadow-[0_25px_70px_rgba(63,48,33,0.18)] backdrop-blur-2xl transition-all duration-200 ${
                  serviceOpen
                    ? "pointer-events-auto translate-y-0 opacity-100"
                    : "pointer-events-none -translate-y-2 opacity-0"
                }`}
              >
                {selectedCategory.services.map((service) => (
                  <button
                    key={service}
                    type="button"
                    onClick={() => {
                      setSelectedService(service);
                      setServiceOpen(false);
                    }}
                    className={`w-full rounded-[13px] px-4 py-2.5 text-left text-[13px] text-[var(--cm-text)] transition-colors hover:bg-[var(--cm-surface)] ${
                      selectedService === service ? "bg-[var(--cm-surface)]" : ""
                    }`}
                  >
                    {service}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="hero-mobile-actions mt-5 grid grid-cols-1 gap-2 sm:mt-4 sm:flex sm:flex-wrap sm:items-center sm:gap-x-2 sm:gap-y-2">
            <button
              onClick={handleContinue}
              className="inline-flex w-full items-center justify-center gap-2 rounded-[13px] bg-[var(--cm-deep)] px-6 py-3.5 text-[14px] font-medium text-white shadow-[0_10px_25px_rgba(17,24,32,0.16)] transition-all duration-300 hover:-translate-y-0.5 hover:bg-[var(--cm-deep-hover)] sm:w-auto"
            >
              Continue
              <ArrowRight className="h-4 w-4" />
            </button>

            <button
              onClick={() => onNavigate("resources")}
              className="inline-flex w-full items-center justify-center gap-2 rounded-[13px] border border-[var(--cm-gold)]/65 bg-[var(--cm-bg-elevated)]/70 px-4 py-3.5 text-[14px] font-medium text-[var(--cm-gold)] transition-colors hover:bg-[var(--cm-bg-elevated)]/70 sm:w-auto sm:border-0 sm:bg-transparent sm:justify-start"
            >
              <BookOpen className="h-4 w-4 text-[var(--cm-text-muted)]" />
              Explore Resources
            </button>

            <button
              onClick={scrollToHowItWorks}
              className="hidden items-center justify-center gap-2 rounded-[13px] px-4 py-3.5 text-[14px] text-[var(--cm-text-secondary)] transition-colors hover:bg-[var(--cm-bg-elevated)]/45 sm:inline-flex sm:justify-start"
            >
              <Play className="h-4 w-4 text-[var(--cm-text-muted)]" />
              How it works
            </button>
          </div>

          <div className="mt-5 hidden flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[var(--cm-text-muted)] sm:flex sm:text-[12px]">
            <span>Projects</span>
            <span className="text-[var(--cm-text-faint)]">•</span>
            <span>Assignments</span>
            <span className="text-[var(--cm-text-faint)]">•</span>
            <span>Reports</span>
            <span className="text-[var(--cm-text-faint)]">•</span>
            <span>Presentations</span>
            <span className="text-[var(--cm-text-faint)]">•</span>
            <span>Resources</span>
          </div>
        </div>
      </div>
    </section>
  );
}
