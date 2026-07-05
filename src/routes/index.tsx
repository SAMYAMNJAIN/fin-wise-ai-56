import { createFileRoute, Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import {
  Sparkles,
  LineChart,
  ShieldAlert,
  Wallet,
  Upload,
  MessagesSquare,
  ArrowRight,
  CheckCircle2,
} from "lucide-react";

export const Route = createFileRoute("/")({
  component: Landing,
});

function Landing() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="sticky top-0 z-30 border-b border-border/60 bg-background/80 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <Link to="/" className="flex items-center gap-2 font-semibold tracking-tight">
            <span className="grid h-8 w-8 place-items-center rounded-lg bg-primary text-primary-foreground shadow-sm">
              ₹
            </span>
            Finlytic
          </Link>
          <nav className="hidden items-center gap-6 text-sm text-muted-foreground md:flex">
            <a href="#features" className="hover:text-foreground">Features</a>
            <a href="#how" className="hover:text-foreground">How it works</a>
            <a href="#security" className="hover:text-foreground">Security</a>
          </nav>
          <div className="flex items-center gap-2">
            <Link to="/auth">
              <Button variant="ghost" size="sm">Sign in</Button>
            </Link>
            <Link to="/auth">
              <Button size="sm">Get started</Button>
            </Link>
          </div>
        </div>
      </header>

      <main>
        <section className="mx-auto max-w-6xl px-6 pt-20 pb-16 text-center">
          <div className="mx-auto inline-flex items-center gap-2 rounded-full border border-border bg-accent/50 px-3 py-1 text-xs text-accent-foreground">
            <Sparkles className="h-3.5 w-3.5" /> Powered by AI
          </div>
          <h1 className="mx-auto mt-6 max-w-3xl text-balance text-5xl font-semibold tracking-tight md:text-6xl">
            Your money, finally <span className="text-primary">understood.</span>
          </h1>
          <p className="mx-auto mt-5 max-w-xl text-lg text-muted-foreground">
            Finlytic turns raw transactions into clear insights — budgets that hold, forecasts you can trust,
            and fraud you'd otherwise miss.
          </p>
          <div className="mt-8 flex justify-center gap-3">
            <Link to="/auth">
              <Button size="lg" className="gap-2">
                Start free <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
            <a href="#features">
              <Button size="lg" variant="outline">See features</Button>
            </a>
          </div>
          <p className="mt-4 text-xs text-muted-foreground">
            10,000+ pre-loaded sample transactions · No credit card required
          </p>
        </section>

        <section id="features" className="mx-auto max-w-6xl px-6 pb-24">
          <div className="grid gap-4 md:grid-cols-3">
            {FEATURES.map((f) => (
              <div
                key={f.title}
                className="rounded-xl border border-border bg-card p-6 shadow-sm transition hover:shadow-md"
              >
                <div className="grid h-10 w-10 place-items-center rounded-lg bg-accent text-accent-foreground">
                  <f.icon className="h-5 w-5" />
                </div>
                <h3 className="mt-4 text-lg font-semibold">{f.title}</h3>
                <p className="mt-2 text-sm text-muted-foreground">{f.body}</p>
              </div>
            ))}
          </div>
        </section>

        <section id="how" className="border-y border-border bg-secondary/40">
          <div className="mx-auto max-w-6xl px-6 py-20">
            <h2 className="text-3xl font-semibold tracking-tight">How it works</h2>
            <div className="mt-8 grid gap-6 md:grid-cols-3">
              {STEPS.map((s, i) => (
                <div key={s.title} className="rounded-xl bg-background p-6 shadow-sm">
                  <div className="text-sm font-medium text-primary">Step {i + 1}</div>
                  <div className="mt-2 text-lg font-semibold">{s.title}</div>
                  <p className="mt-2 text-sm text-muted-foreground">{s.body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section id="security" className="mx-auto max-w-4xl px-6 py-20">
          <h2 className="text-3xl font-semibold tracking-tight">Built with security first</h2>
          <ul className="mt-6 space-y-3 text-sm text-muted-foreground">
            {[
              "Row-level security on every table — your data is scoped to your account",
              "AI advisor runs server-side; API keys never touch the browser",
              "Leaked-password protection during signup",
              "Encrypted-in-transit with modern TLS by default",
            ].map((line) => (
              <li key={line} className="flex items-start gap-3">
                <CheckCircle2 className="mt-0.5 h-4 w-4 text-primary" />
                {line}
              </li>
            ))}
          </ul>
          <div className="mt-8">
            <Link to="/auth">
              <Button size="lg" className="gap-2">
                Try Finlytic <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
          </div>
        </section>
      </main>

      <footer className="border-t border-border py-8 text-center text-xs text-muted-foreground">
        © {new Date().getFullYear()} Finlytic · AI Personal Finance Advisor
      </footer>
    </div>
  );
}

const FEATURES = [
  {
    icon: LineChart,
    title: "Smart Dashboard",
    body: "See income, expenses, savings, category mix and 12-month trends at a glance.",
  },
  {
    icon: MessagesSquare,
    title: "AI Advisor",
    body: "Chat with an advisor that already knows your spending, budgets and goals.",
  },
  {
    icon: ShieldAlert,
    title: "Fraud Detection",
    body: "Statistical anomaly detection flags unusual amounts per category, instantly.",
  },
  {
    icon: Wallet,
    title: "Budgets",
    body: "Set monthly limits per category and track live progress bars as you spend.",
  },
  {
    icon: Sparkles,
    title: "Expense Forecast",
    body: "Linear-regression model on your history predicts next month's spend with a confidence score.",
  },
  {
    icon: Upload,
    title: "Import Anywhere",
    body: "Upload CSV or Excel from any bank statement. Auto-categorization included.",
  },
];

const STEPS = [
  { title: "Sign up in seconds", body: "Email or Google. We seed a rich sample dataset so you can explore instantly." },
  { title: "Bring your data", body: "Upload a CSV / Excel statement, or edit inline. We normalize and categorize." },
  { title: "Get advice that fits", body: "Chat with the AI advisor, review forecasts, act on anomaly alerts." },
];
