import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, CheckCircle2, Shield, Sparkles, Users, Workflow } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { Badge, Button, Card } from "@/components/ui";

export const Route = createFileRoute("/about")({
  head: () => ({
    meta: [
      { title: "About CampusMate | Student-First Academic Support" },
      {
        name: "description",
        content:
          "Learn how CampusMate brings academic project support, student resources and a calmer workflow together for students.",
      },
      {
        property: "og:title",
        content: "About CampusMate | Student-First Academic Support",
      },
      { property: "og:type", content: "website" },
      { property: "og:image", content: "/campusmate-logo.png" },
    ],
  }),
  component: AboutPage,
});

const principles = [
  {
    icon: Sparkles,
    title: "Simple by design",
    text: "Students should understand what to do next without learning a complicated marketplace.",
  },
  {
    icon: Shield,
    title: "Private by default",
    text: "Requests, reference files and workspace activity are designed around student-level access and secure delivery.",
  },
  {
    icon: Users,
    title: "One Support Team",
    text: "No juggling multiple providers. Your request, questions and progress stay in one place.",
  },
  {
    icon: Workflow,
    title: "Clear from start to finish",
    text: "A request moves through clear stages so you know when it is submitted, reviewed, priced and delivered.",
  },
];

const numbers = [
  ["01", "Choose", "Tell us what you are working on."],
  ["02", "Brief", "Share the subject, requirements, files and deadline."],
  ["03", "Review", "The Support Team checks the brief and confirms the plan."],
  ["04", "Track", "Keep updates, pricing and deliverables together."],
] as const;

function AboutPage() {
  return (
    <AppShell>
      <section className="mx-auto max-w-6xl px-5 pb-16 pt-14 sm:px-8 sm:pt-20">
        <div className="grid gap-10 lg:grid-cols-[1.15fr_0.85fr] lg:items-end">
          <div>
            <Badge tone="outline">About CampusMate</Badge>
            <h1 className="display-xl mt-7 max-w-4xl">
              Academic support should make college work feel clearer.
            </h1>
            <p className="mt-7 max-w-2xl text-[16px] leading-8 text-muted-foreground">
              CampusMate is a student-first academic support platform for the work that sits around
              a semester: projects, assignments, documentation, presentations and useful study
              resources.
            </p>
          </div>
          <Card className="grain overflow-hidden bg-foreground p-8 text-background sm:p-10">
            <p className="eyebrow text-background/55">The idea</p>
            <p className="display-md mt-8 text-2xl leading-tight sm:text-3xl">
              Less scattered work. More confidence about the next step.
            </p>
            <p className="mt-6 text-sm leading-7 text-background/60">
              The experience is intentionally calm: choose what you need, give the Support Team
              context, follow the request and keep the finished work organised.
            </p>
          </Card>
        </div>
      </section>

      <section className="border-y border-hairline bg-surface">
        <div className="mx-auto max-w-6xl px-5 py-20 sm:px-8 sm:py-24">
          <div className="max-w-2xl">
            <p className="eyebrow">What we are building</p>
            <h2 className="display-lg mt-6">
              A better place for the work between lectures and deadlines.
            </h2>
            <p className="mt-5 text-[15px] leading-8 text-muted-foreground">
              Students often have to manage briefs, reference files, reports, presentations,
              questions and deadlines across too many places. CampusMate brings that workflow into
              one focused experience.
            </p>
          </div>
          <div className="mt-14 grid gap-px overflow-hidden rounded-3xl border border-hairline bg-border md:grid-cols-2">
            {principles.map((item) => {
              const Icon = item.icon;
              return (
                <article key={item.title} className="bg-background p-8 sm:p-10">
                  <span className="grid h-10 w-10 place-items-center rounded-full border border-hairline">
                    <Icon className="h-4 w-4" />
                  </span>
                  <h3 className="display-md mt-8 text-2xl">{item.title}</h3>
                  <p className="mt-4 text-sm leading-7 text-muted-foreground">{item.text}</p>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 py-20 sm:px-8 sm:py-28">
        <div className="grid gap-12 lg:grid-cols-[0.75fr_1.25fr]">
          <div>
            <p className="eyebrow">The student journey</p>
            <h2 className="display-lg mt-6">Designed around one question: what do I do next?</h2>
          </div>
          <div className="grid gap-0 rounded-3xl border border-hairline overflow-hidden">
            {numbers.map(([number, title, text]) => (
              <div
                key={number}
                className="grid gap-4 border-b border-hairline p-7 last:border-b-0 sm:grid-cols-[70px_150px_1fr] sm:items-center"
              >
                <span className="text-xs tracking-[0.18em] text-ink-faint">{number}</span>
                <span className="font-medium">{title}</span>
                <span className="text-sm leading-7 text-muted-foreground">{text}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="border-t border-hairline bg-surface">
        <div className="mx-auto max-w-6xl px-5 py-20 sm:px-8 sm:py-28">
          <div className="grid gap-10 lg:grid-cols-2">
            <div>
              <p className="eyebrow">What you can use it for</p>
              <h2 className="display-lg mt-6">
                From your first project idea to the final submission.
              </h2>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {[
                "Academic projects",
                "Assignments",
                "Project reports",
                "Presentations",
                "Research assistance",
                "Viva preparation",
                "Study resources",
                "Templates & papers",
              ].map((item) => (
                <div
                  key={item}
                  className="rounded-2xl border border-hairline bg-background px-5 py-4 text-sm transition-transform duration-300 hover:-translate-y-0.5"
                >
                  {item}
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 py-20 sm:px-8 sm:py-28">
        <div className="flex flex-col justify-between gap-8 rounded-3xl border border-hairline bg-background p-8 sm:p-12 md:flex-row md:items-end">
          <div className="max-w-xl">
            <p className="eyebrow">Ready when you are</p>
            <h2 className="display-lg mt-6 text-4xl">Start with whatever is on your list.</h2>
            <p className="mt-5 text-sm leading-7 text-muted-foreground">
              Browse student help, explore the resource library or create an account to start a
              request.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link to="/services">
              <Button size="lg">
                Get help <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
            <Link to="/auth" search={{ mode: "signup" }}>
              <Button size="lg" variant="outline">
                Sign Up
              </Button>
            </Link>
          </div>
        </div>
      </section>
    </AppShell>
  );
}
