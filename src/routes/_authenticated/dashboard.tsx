import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect } from "react";
import { ensureDemoData, getDashboard } from "@/lib/finance.functions";
import { formatINR, formatDate, CATEGORY_COLORS } from "@/lib/format";
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  LineChart,
  Line,
  Legend,
} from "recharts";
import { ArrowDownRight, ArrowUpRight, Wallet, TrendingUp, Activity } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({
    meta: [{ title: "Dashboard — Finlytic" }],
  }),
  component: DashboardPage,
});

function DashboardPage() {
  const qc = useQueryClient();
  const seed = useServerFn(ensureDemoData);
  const fetchDashboard = useServerFn(getDashboard);

  // Seed once on first mount
  const seedMutation = useMutation({
    mutationFn: () => seed({}),
    onSuccess: (r) => {
      if (r?.seeded) qc.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });
  useEffect(() => {
    seedMutation.mutate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const { data, isLoading } = useQuery({
    queryKey: ["dashboard"],
    queryFn: () => fetchDashboard({}),
  });

  if (isLoading || !data) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-9 w-64" />
        <div className="grid gap-4 md:grid-cols-4">
          {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-28" />)}
        </div>
        <Skeleton className="h-80" />
      </div>
    );
  }

  const { totals, byCategory, byMonth, recent } = data;

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-semibold tracking-tight">Dashboard</h1>
        <p className="text-sm text-muted-foreground">
          {totals.txnCount.toLocaleString("en-IN")} transactions analyzed
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-4">
        <KPI title="Total Income" value={formatINR(totals.income)} icon={ArrowDownRight} tone="pos" />
        <KPI title="Total Expenses" value={formatINR(totals.expense)} icon={ArrowUpRight} tone="neg" />
        <KPI title="Net Savings" value={formatINR(totals.savings)} icon={Wallet} tone={totals.savings >= 0 ? "pos" : "neg"} />
        <KPI title="Health Score" value={`${totals.healthScore}/100`} icon={Activity} tone="pri" />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="rounded-xl border bg-card p-5 lg:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-semibold">Income vs Expenses (12 months)</h2>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </div>
          <div className="h-72">
            <ResponsiveContainer>
              <LineChart data={byMonth}>
                <CartesianGrid stroke="hsl(var(--border))" strokeDasharray="3 3" />
                <XAxis dataKey="month" fontSize={12} tickFormatter={(m) => m.slice(5)} />
                <YAxis fontSize={12} tickFormatter={(v) => `₹${(v / 1000).toFixed(0)}k`} />
                <Tooltip formatter={(v: number) => formatINR(v)} />
                <Legend />
                <Line type="monotone" dataKey="income" stroke="var(--chart-2)" strokeWidth={2} dot={false} />
                <Line type="monotone" dataKey="expense" stroke="var(--chart-1)" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border bg-card p-5">
          <h2 className="mb-4 font-semibold">Expense Breakdown</h2>
          <div className="h-72">
            <ResponsiveContainer>
              <PieChart>
                <Pie
                  data={byCategory.slice(0, 8)}
                  dataKey="amount"
                  nameKey="category"
                  innerRadius={55}
                  outerRadius={90}
                  paddingAngle={2}
                >
                  {byCategory.slice(0, 8).map((c) => (
                    <Cell key={c.category} fill={CATEGORY_COLORS[c.category] ?? "#94a3b8"} />
                  ))}
                </Pie>
                <Tooltip formatter={(v: number) => formatINR(v)} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-xl border bg-card p-5">
          <h2 className="mb-4 font-semibold">Top Categories</h2>
          <div className="h-64">
            <ResponsiveContainer>
              <BarChart data={byCategory.slice(0, 8)} layout="vertical">
                <CartesianGrid stroke="hsl(var(--border))" strokeDasharray="3 3" horizontal={false} />
                <XAxis type="number" fontSize={12} tickFormatter={(v) => `₹${(v / 1000).toFixed(0)}k`} />
                <YAxis type="category" dataKey="category" fontSize={12} width={90} />
                <Tooltip formatter={(v: number) => formatINR(v)} />
                <Bar dataKey="amount" radius={[0, 4, 4, 0]}>
                  {byCategory.slice(0, 8).map((c) => (
                    <Cell key={c.category} fill={CATEGORY_COLORS[c.category] ?? "#94a3b8"} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border bg-card p-5">
          <h2 className="mb-4 font-semibold">Recent Transactions</h2>
          <ul className="space-y-2">
            {recent.map((r) => (
              <li key={r.id} className="flex items-center justify-between gap-3 rounded-md px-2 py-2 hover:bg-muted/40">
                <div className="min-w-0">
                  <div className="truncate text-sm font-medium">{r.description}</div>
                  <div className="text-xs text-muted-foreground">
                    {formatDate(r.txn_date)} · {r.category}
                  </div>
                </div>
                <div
                  className={`text-sm font-semibold ${r.txn_type === "Income" ? "text-[color:var(--success)]" : "text-foreground"}`}
                >
                  {r.txn_type === "Income" ? "+" : "−"}
                  {formatINR(r.amount)}
                </div>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}

function KPI({
  title,
  value,
  icon: Icon,
  tone,
}: {
  title: string;
  value: string;
  icon: React.ComponentType<{ className?: string }>;
  tone: "pos" | "neg" | "pri";
}) {
  const toneClass =
    tone === "pos"
      ? "bg-[color:var(--success)]/10 text-[color:var(--success)]"
      : tone === "neg"
        ? "bg-destructive/10 text-destructive"
        : "bg-primary/10 text-primary";
  return (
    <div className="rounded-xl border bg-card p-5">
      <div className="flex items-center justify-between">
        <span className="text-xs uppercase tracking-wider text-muted-foreground">{title}</span>
        <span className={`grid h-8 w-8 place-items-center rounded-md ${toneClass}`}>
          <Icon className="h-4 w-4" />
        </span>
      </div>
      <div className="mt-3 text-2xl font-semibold tracking-tight">{value}</div>
    </div>
  );
}