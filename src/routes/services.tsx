import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { ArrowRight, AlertTriangle, BookOpen, Code2, GraduationCap, Search } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { Badge, Button, Card, EmptyState, Input, Skeleton } from "@/components/ui";
import { useRealtimeRefresh } from "@/lib/useRealtimeRefresh";
import { supabase } from "@/integrations/supabase/client";
import { formatCurrency } from "@/lib/constants";
import type { Category, Service } from "@/lib/types";

export const Route = createFileRoute("/services")({
  head: () => ({
    meta: [
      { title: "Academic Services for Students | CampusMate" },
      {
        name: "description",
        content:
          "Browse academic projects, documentation, assignments, presentations, research support and other student help.",
      },
      {
        property: "og:title",
        content: "Academic Services for Students | CampusMate",
      },
      { property: "og:type", content: "website" },
      { property: "og:image", content: "/campusmate-logo.png" },
      {
        property: "og:description",
        content: "Academic projects, support and useful resources for students.",
      },
    ],
  }),
  component: ServicesPage,
});

const categoryIcons: Record<string, React.ElementType> = {
  Code2,
  GraduationCap,
  BookOpen,
};

function ServicesPage() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [query, setQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState("all");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);

  const load = () => {
    setLoading(true);
    setLoadError(false);

    Promise.all([
      supabase.from("categories").select("*").eq("is_active", true).order("sort_order"),
      supabase.from("services").select("*").eq("is_active", true).order("sort_order"),
    ])
      .then(([c, s]) => {
        if (c.error || s.error) throw c.error ?? s.error;
        setCategories((c.data as Category[] | null) ?? []);
        setServices((s.data as Service[] | null) ?? []);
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

  // Admin catalog edits (price, availability, new services) should appear
  // to browsing students immediately, not after a refresh.
  useRealtimeRefresh(["services", "categories"], load);

  const serviceMatches = useMemo(() => {
    const term = query.trim().toLowerCase();

    return services.filter((service) => {
      const categoryMatch = activeCategory === "all" || service.category_id === activeCategory;
      const searchMatch =
        !term ||
        service.name.toLowerCase().includes(term) ||
        service.description?.toLowerCase().includes(term);

      return categoryMatch && searchMatch;
    });
  }, [activeCategory, query, services]);

  return (
    <AppShell>
      <section className="mx-auto max-w-6xl px-5 pb-10 pt-14 sm:px-8 sm:pt-20">
        <div className="flex flex-col justify-between gap-8 lg:flex-row lg:items-end">
          <div className="max-w-2xl">
            <p className="eyebrow">Services</p>
            <h1 className="display-lg mt-6">Find the right service for the work on your list.</h1>
            <p className="mt-5 max-w-xl text-[15px] leading-8 text-muted-foreground">
              Choose a starting point, share your context, and let the Support Team help you move
              forward with confidence.
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-2 text-xs text-muted-foreground">
            <span className="h-2 w-2 rounded-full bg-foreground" />
            {loading ? "Loading services" : `${services.length} services available`}
          </div>
        </div>

        <div className="mt-12 flex flex-col gap-4 rounded-3xl border border-hairline bg-surface p-4 sm:p-5 md:flex-row md:items-center">
          <div className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint" />
            <Input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              className="h-12 rounded-full border-transparent bg-background pl-11"
              placeholder="Search projects, assignments, reports..."
              aria-label="Search services"
            />
          </div>

          <div className="flex max-w-full gap-2 overflow-x-auto pb-1 md:max-w-[55%] md:pb-0">
            <button
              onClick={() => setActiveCategory("all")}
              className={`shrink-0 rounded-full border px-4 py-2.5 text-[13px] transition-colors ${
                activeCategory === "all"
                  ? "border-foreground bg-foreground text-background"
                  : "border-hairline bg-background text-foreground hover:bg-muted"
              }`}
            >
              Everything
            </button>

            {categories.map((category) => (
              <button
                key={category.id}
                onClick={() => setActiveCategory(category.id)}
                className={`shrink-0 rounded-full border px-4 py-2.5 text-[13px] transition-colors ${
                  activeCategory === category.id
                    ? "border-foreground bg-foreground text-background"
                    : "border-hairline bg-background text-foreground hover:bg-muted"
                }`}
              >
                {category.name}
              </button>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 pb-28 sm:px-8">
        {loadError ? (
          <EmptyState
            icon={AlertTriangle}
            title="Couldn't load services"
            description="Something went wrong reaching the Support Team's catalog. Check your connection and try again."
            action={
              <Button variant="outline" onClick={load}>
                Retry
              </Button>
            }
          />
        ) : loading ? (
          <div className="grid gap-6 lg:grid-cols-3">
            {[0, 1, 2].map((key) => (
              <Card key={key} className="overflow-hidden p-8">
                <Skeleton className="h-8 w-36" />
                <Skeleton className="mt-8 h-4 w-full" />
                <Skeleton className="mt-3 h-4 w-3/4" />
                <Skeleton className="mt-10 h-4 w-2/3" />
                <Skeleton className="mt-4 h-4 w-1/2" />
              </Card>
            ))}
          </div>
        ) : (
          <div className="grid gap-6 lg:grid-cols-3">
            {categories.map((category) => {
              const Icon = categoryIcons[category.icon ?? ""] ?? BookOpen;
              const items = serviceMatches.filter((service) => service.category_id === category.id);

              if (activeCategory !== "all" && activeCategory !== category.id) return null;

              return (
                <Card key={category.id} className="overflow-hidden" interactive>
                  <div className="border-b border-hairline p-7 sm:p-8">
                    <div className="flex items-start justify-between gap-4">
                      <span className="grid h-11 w-11 place-items-center rounded-full border border-hairline text-foreground">
                        <Icon className="h-4 w-4" />
                      </span>
                      <Badge tone="outline">{items.length} services</Badge>
                    </div>

                    <h2 className="display-md mt-8 text-2xl">{category.name}</h2>
                    <p className="mt-3 text-sm leading-7 text-muted-foreground">
                      {category.description}
                    </p>
                  </div>

                  <ul className="divide-y divide-border">
                    {items.map((service) => (
                      <li key={service.id}>
                        {category.slug === "digital-resources" ? (
                          <Link
                            to="/resources"
                            search={{ type: service.name }}
                            className="group flex w-full items-center justify-between gap-4 px-7 py-4 text-left transition-colors hover:bg-muted sm:px-8"
                          >
                            <span className="min-w-0">
                              <span className="block truncate text-sm text-foreground">
                                {service.name}
                              </span>
                              <span className="mt-1 block truncate text-xs text-ink-faint">
                                {service.base_price > 0
                                  ? `From ${formatCurrency(service.base_price)}`
                                  : "Free in the resource library"}
                              </span>
                            </span>
                            <ArrowRight className="h-4 w-4 shrink-0 text-ink-faint transition-transform duration-300 group-hover:translate-x-1 group-hover:text-foreground" />
                          </Link>
                        ) : (
                          <Link
                            to="/request"
                            search={{ service: service.id }}
                            className="group flex w-full items-center justify-between gap-4 px-7 py-4 text-left transition-colors hover:bg-muted sm:px-8"
                          >
                            <span className="min-w-0">
                              <span className="block truncate text-sm text-foreground">
                                {service.name}
                              </span>
                              <span className="mt-1 block truncate text-xs text-ink-faint">
                                {service.base_price > 0
                                  ? `Starting from ${formatCurrency(service.base_price)}`
                                  : "Available on request"}
                              </span>
                            </span>
                            <ArrowRight className="h-4 w-4 shrink-0 text-ink-faint transition-transform duration-300 group-hover:translate-x-1 group-hover:text-foreground" />
                          </Link>
                        )}
                      </li>
                    ))}

                    {items.length === 0 && (
                      <li className="px-8 py-8 text-sm text-muted-foreground">
                        No services match your search in this category.
                      </li>
                    )}
                  </ul>
                </Card>
              );
            })}

            {serviceMatches.length === 0 && (
              <Card className="lg:col-span-3 p-12 text-center">
                <p className="eyebrow">No matches</p>
                <h2 className="display-md mt-5 text-2xl">Nothing matched that search.</h2>
                <p className="mx-auto mt-3 max-w-md text-sm leading-7 text-muted-foreground">
                  Try a broader term or switch back to all services.
                </p>
                <button
                  onClick={() => {
                    setQuery("");
                    setActiveCategory("all");
                  }}
                  className="mt-6 rounded-full border border-hairline px-5 py-2.5 text-sm transition-colors hover:bg-foreground hover:text-background"
                >
                  Reset filters
                </button>
              </Card>
            )}
          </div>
        )}
      </section>
    </AppShell>
  );
}
