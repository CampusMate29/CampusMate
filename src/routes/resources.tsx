import { createFileRoute, useNavigate } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, ArrowRight, FileText, Search, SlidersHorizontal } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { ResourceUnlockDrawer } from "@/components/ResourceUnlockDrawer";
import { Badge, Button, Card, EmptyState, Input, Skeleton, Toast } from "@/components/ui";
import { useRealtimeRefresh } from "@/lib/useRealtimeRefresh";
import { supabase } from "@/integrations/supabase/client";
import { formatCurrency } from "@/lib/constants";
import type { Resource, Semester, Subject, University } from "@/lib/types";
import { useAuth } from "@/context/AuthContext";

export const Route = createFileRoute("/resources")({
  validateSearch: (search: Record<string, unknown>): { type?: string } =>
    typeof search["type"] === "string" ? { type: search["type"] } : {},
  head: () => ({
    meta: [
      {
        title: "Student Resource Library — Notes, PYQs & Study Guides | CampusMate",
      },
      {
        name: "description",
        content:
          "Browse organised subject notes, previous year papers, question banks and study guides by university, course and semester.",
      },
      {
        property: "og:title",
        content: "Student Resource Library | CampusMate",
      },
      {
        property: "og:description",
        content:
          "Organised notes, previous-year papers, question banks and study guides for students.",
      },
    ],
  }),
  component: ResourcesPage,
});

function ResourcesPage() {
  const { user, profile } = useAuth();
  const navigate = useNavigate();
  const { type: incomingType } = Route.useSearch();
  const [universities, setUniversities] = useState<University[]>([]);
  const [resources, setResources] = useState<Resource[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [semesters, setSemesters] = useState<Semester[]>([]);
  const [query, setQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [visibilityFilter, setVisibilityFilter] = useState("all");
  const [semesterFilter, setSemesterFilter] = useState("all");
  const [subjectFilter, setSubjectFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const appliedIncomingType = useRef(false);

  const load = () => {
    setLoading(true);
    setLoadError(false);

    Promise.all([
      // CampusMate currently serves UPES only. Scope this at the query level
      // rather than filtering client-side so a future second university can
      // be added by removing this filter, not by rewriting the page.
      supabase.from("universities").select("*").eq("slug", "upes").order("name"),
      supabase
        .from("resources")
        .select("*")
        .eq("is_published", true)
        .order("created_at", { ascending: false })
        .limit(24),
      // Loaded alongside resources so the Semester/Subject filters below
      // always reflect the current catalog hierarchy, the same one admins
      // assign resources to in AdminCatalog.
      supabase.from("subjects").select("*").order("name"),
      supabase.from("semesters").select("*").order("sort_order"),
    ])
      .then(([u, r, subj, sem]) => {
        if (u.error || r.error || subj.error || sem.error)
          throw u.error ?? r.error ?? subj.error ?? sem.error;
        setUniversities((u.data as University[] | null) ?? []);
        setResources((r.data as Resource[] | null) ?? []);
        setSubjects((subj.data as Subject[] | null) ?? []);
        setSemesters((sem.data as Semester[] | null) ?? []);
        setLoading(false);
      })
      .catch(() => {
        setLoadError(true);
        setLoading(false);
      });
  };

  useEffect(() => {
    load();
  }, []);

  // New/updated resources from the admin catalog should appear here live.
  useRealtimeRefresh(["resources", "universities", "subjects", "semesters"], load);

  const resourceTypes = useMemo(
    () => Array.from(new Set(resources.map((resource) => resource.type).filter(Boolean))),
    [resources],
  );

  // Arriving from a "Digital Resources" category card elsewhere in the app —
  // land here with the matching type pre-selected instead of dumping the
  // user on an unfiltered list.
  useEffect(() => {
    if (!incomingType || loading || appliedIncomingType.current) return;
    appliedIncomingType.current = true;

    const normalize = (value: string) => value.toLowerCase().replace(/[\s_-]+/g, "");
    const target = normalize(incomingType);
    const matchedType = resourceTypes.find((type) => normalize(type) === target);

    if (matchedType) {
      setTypeFilter(matchedType);
    } else {
      setQuery(incomingType);
    }
  }, [incomingType, loading, resourceTypes]);

  const subjectById = useMemo(() => new Map(subjects.map((s) => [s.id, s])), [subjects]);

  // Subjects narrow to the chosen semester, mirroring how the admin form
  // groups them — picking a semester should immediately shrink the subject
  // list rather than leaving irrelevant subjects selectable.
  const subjectOptions = useMemo(() => {
    if (semesterFilter === "all") return subjects;
    return subjects.filter((subject) => subject.semester_id === semesterFilter);
  }, [subjects, semesterFilter]);

  useEffect(() => {
    // If a subject was selected and the semester filter changes to
    // something that no longer contains it, clear the now-invalid subject
    // filter instead of silently showing zero results.
    if (subjectFilter === "all") return;
    const stillValid = subjectOptions.some((subject) => subject.id === subjectFilter);
    if (!stillValid) setSubjectFilter("all");
  }, [subjectOptions, subjectFilter]);

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase();

    return resources.filter((resource) => {
      const searchMatch =
        !term ||
        resource.title.toLowerCase().includes(term) ||
        resource.description?.toLowerCase().includes(term);
      const typeMatch = typeFilter === "all" || resource.type === typeFilter;
      const visibilityMatch =
        visibilityFilter === "all" || resource.visibility === visibilityFilter;
      const subject = subjectById.get(resource.subject_id);
      const semesterMatch = semesterFilter === "all" || subject?.semester_id === semesterFilter;
      const subjectMatch = subjectFilter === "all" || resource.subject_id === subjectFilter;

      return searchMatch && typeMatch && visibilityMatch && semesterMatch && subjectMatch;
    });
  }, [query, resources, typeFilter, visibilityFilter, semesterFilter, subjectFilter, subjectById]);

  const [selectedResource, setSelectedResource] = useState<Resource | null>(null);

  const openResource = (resource?: Resource) => {
    if (!user) {
      void navigate({ to: "/auth", search: { mode: "login" } });
      return;
    }
    if (!resource) {
      setToast("Select a resource from the list below to open it.");
      return;
    }
    setSelectedResource(resource);
  };

  return (
    <AppShell>
      <section className="mx-auto max-w-6xl px-5 pb-10 pt-14 sm:px-8 sm:pt-20">
        <div className="flex flex-col justify-between gap-8 lg:flex-row lg:items-end">
          <div className="max-w-2xl">
            <p className="eyebrow">Resource library</p>
            <h1 className="display-lg mt-6">Find what you need for the next class.</h1>
            <p className="mt-5 max-w-xl text-[15px] leading-8 text-muted-foreground">
              Discover organised notes, previous papers, question banks and study guides. Preview
              the library publicly, then sign in to open protected files.
            </p>
          </div>

          {!user && (
            <button
              onClick={() => openResource()}
              className="shrink-0 rounded-full bg-[var(--cm-deep)] px-5 py-3 text-sm text-white transition-colors hover:bg-[var(--cm-deep-hover)]"
            >
              Log in to access
            </button>
          )}
        </div>

        <div className="mt-12 grid gap-4 lg:grid-cols-[minmax(0,1fr)_auto]">
          <div className="relative">
            <Search className="pointer-events-none absolute left-5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint" />
            <Input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              className="h-14 rounded-full pl-12"
              placeholder="Search notes, papers, guides..."
              aria-label="Search resources"
            />
          </div>

          <div className="flex items-center gap-2 overflow-x-auto rounded-full border border-hairline bg-surface p-1.5">
            <SlidersHorizontal className="ml-3 h-4 w-4 shrink-0 text-ink-faint" />
            <FilterButton
              active={visibilityFilter === "all"}
              onClick={() => setVisibilityFilter("all")}
            >
              All
            </FilterButton>
            <FilterButton
              active={visibilityFilter === "free"}
              onClick={() => setVisibilityFilter("free")}
            >
              Free
            </FilterButton>
            <FilterButton
              active={visibilityFilter === "paid"}
              onClick={() => setVisibilityFilter("paid")}
            >
              Paid
            </FilterButton>
          </div>
        </div>

        {resourceTypes.length > 0 && (
          <div className="mt-5 flex gap-2 overflow-x-auto pb-1">
            <FilterButton active={typeFilter === "all"} onClick={() => setTypeFilter("all")}>
              All resource types
            </FilterButton>
            {resourceTypes.map((type) => (
              <FilterButton
                key={type}
                active={typeFilter === type}
                onClick={() => setTypeFilter(type)}
              >
                {type}
              </FilterButton>
            ))}
          </div>
        )}

        {(semesters.length > 0 || subjects.length > 0) && (
          <div className="mt-3 grid grid-cols-2 gap-3 sm:max-w-md">
            <label className="space-y-1.5">
              <span className="text-[11px] font-medium uppercase tracking-wide text-ink-faint">
                Semester
              </span>
              <select
                value={semesterFilter}
                onChange={(event) => setSemesterFilter(event.target.value)}
                className="h-11 w-full rounded-xl border border-hairline bg-surface px-3 text-sm"
                aria-label="Filter by semester"
              >
                <option value="all">All semesters</option>
                {semesters.map((semester) => (
                  <option key={semester.id} value={semester.id}>
                    {semester.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1.5">
              <span className="text-[11px] font-medium uppercase tracking-wide text-ink-faint">
                Subject
              </span>
              <select
                value={subjectFilter}
                onChange={(event) => setSubjectFilter(event.target.value)}
                className="h-11 w-full rounded-xl border border-hairline bg-surface px-3 text-sm"
                aria-label="Filter by subject"
              >
                <option value="all">All subjects</option>
                {subjectOptions.map((subject) => (
                  <option key={subject.id} value={subject.id}>
                    {subject.name}
                  </option>
                ))}
              </select>
            </label>
          </div>
        )}
      </section>

      <section className="mx-auto max-w-6xl px-5 pb-28 sm:px-8">
        <div className="grid gap-8 lg:grid-cols-[250px_minmax(0,1fr)]">
          <aside className="h-fit rounded-3xl border border-hairline bg-surface p-6">
            <p className="eyebrow">Browse your university</p>
            <div className="mt-4 flex flex-col">
              {loading ? (
                [0, 1, 2].map((item) => <Skeleton key={item} className="my-2 h-5 w-full" />)
              ) : universities.length > 0 ? (
                universities.map((university) => (
                  <button
                    key={university.id}
                    onClick={() => openResource()}
                    className="group flex items-center justify-between gap-3 border-b border-hairline py-3.5 text-left text-sm text-foreground transition-colors last:border-b-0 hover:text-muted-foreground"
                  >
                    <span className="min-w-0 truncate">{university.name}</span>
                    <ArrowRight className="h-3.5 w-3.5 shrink-0 text-ink-faint transition-transform group-hover:translate-x-1" />
                  </button>
                ))
              ) : (
                <p className="py-3 text-sm text-muted-foreground">
                  Universities will appear here as the library grows.
                </p>
              )}
            </div>

            <div className="mt-7 border-t border-hairline pt-6">
              <p className="text-sm font-medium">Library structure</p>
              <p className="mt-2 text-xs leading-6 text-muted-foreground">
                University → Course → Branch → Semester → Subject → Resource
              </p>
            </div>
          </aside>

          <div>
            <div className="mb-5 flex items-center justify-between gap-4">
              <p className="text-sm text-muted-foreground">
                {loading
                  ? "Loading resources..."
                  : `${filtered.length} resource${filtered.length === 1 ? "" : "s"}`}
              </p>
              <span className="text-xs text-ink-faint">Updated as the library grows</span>
            </div>

            {loadError ? (
              <EmptyState
                icon={AlertTriangle}
                title="Couldn't load resources"
                description="Something went wrong reaching the resource library. Check your connection and try again."
                action={
                  <Button variant="outline" onClick={load}>
                    Retry
                  </Button>
                }
              />
            ) : loading ? (
              <div className="grid gap-5 sm:grid-cols-2">
                {[0, 1, 2, 3].map((item) => (
                  <Card key={item} className="p-7">
                    <Skeleton className="h-10 w-10" />
                    <Skeleton className="mt-8 h-6 w-2/3" />
                    <Skeleton className="mt-4 h-4 w-full" />
                    <Skeleton className="mt-2 h-4 w-4/5" />
                  </Card>
                ))}
              </div>
            ) : (
              <div className="grid gap-5 sm:grid-cols-2">
                {filtered.map((resource) => (
                  <Card key={resource.id} className="group flex flex-col p-7" interactive>
                    <div className="flex items-start justify-between gap-3">
                      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-hairline text-foreground">
                        <FileText className="h-4 w-4" />
                      </span>
                      <Badge tone={resource.visibility === "free" ? "outline" : "solid"}>
                        {resource.visibility === "free" ? "Free" : formatCurrency(resource.price)}
                      </Badge>
                    </div>

                    <p className="mt-7 text-[11px] uppercase tracking-[0.12em] text-ink-faint">
                      {resource.type || "Resource"}
                    </p>
                    <h2 className="display-md mt-3 text-xl">{resource.title}</h2>
                    <p className="mt-3 line-clamp-3 text-sm leading-7 text-muted-foreground">
                      {resource.description ||
                        "A useful academic resource for your study workflow."}
                    </p>

                    <button
                      onClick={() => openResource(resource)}
                      className="mt-auto inline-flex items-center gap-2 self-start pt-7 text-sm text-foreground"
                    >
                      {user
                        ? resource.visibility === "free"
                          ? "Open resource"
                          : "View resource"
                        : "Log in to access"}
                      <ArrowRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1" />
                    </button>
                  </Card>
                ))}

                {filtered.length === 0 && (
                  <Card className="sm:col-span-2">
                    <EmptyState
                      icon={Search}
                      title="No resources found"
                      description="Try another subject, resource type or search term."
                      action={
                        <button
                          onClick={() => {
                            setQuery("");
                            setTypeFilter("all");
                            setVisibilityFilter("all");
                            setSemesterFilter("all");
                            setSubjectFilter("all");
                          }}
                          className="rounded-full border border-hairline px-5 py-2.5 text-sm transition-colors hover:bg-foreground hover:text-background"
                        >
                          Reset filters
                        </button>
                      }
                    />
                  </Card>
                )}
              </div>
            )}
          </div>
        </div>
      </section>

      {toast && <Toast message={toast} onClose={() => setToast(null)} />}
      {selectedResource && user && (
        <ResourceUnlockDrawer
          resource={selectedResource}
          userId={user.id}
          profile={profile}
          onClose={() => setSelectedResource(null)}
        />
      )}
    </AppShell>
  );
}

function FilterButton({
  active,
  children,
  onClick,
}: {
  active: boolean;
  children: ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className={`shrink-0 rounded-full px-3.5 py-2 text-[12px] transition-colors ${
        active
          ? "bg-foreground text-background"
          : "text-muted-foreground hover:bg-muted hover:text-foreground"
      }`}
    >
      {children}
    </button>
  );
}
