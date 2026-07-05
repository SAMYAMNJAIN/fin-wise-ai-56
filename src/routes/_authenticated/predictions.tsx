import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { runPrediction } from "@/lib/finance.functions";
import { formatINR, CATEGORY_COLORS } from "@/lib/format";
import {
  ResponsiveContainer,
  ComposedChart,
  Bar,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Cell,
} from "recharts";
import { Skeleton } from "@/components/ui/skeleton";
import { TrendingUp, Sparkles } from "lucide-react";

export const Route = createFileRoute("/_authenticated/predictions")({
  head: () => ({ meta: [{ title: "Forecast — Finlytic" }] }),
  component: PredictionsPage,
});

function PredictionsPage() {
  const fn = useServerFn(runPrediction);
  const { data, isLoading } = useQuery({
    queryKey: ["prediction"],
    queryFn: () => fn({}),
  });

  if (isLoading || !data) return <Skeleton className="h-96" />;

  return (
    <div className="space-y-8">
      <div>
        <h1 className="flex items-center gap-2 text-3xl font-semibold tracking-tight">
          <TrendingUp className="h-6 w-6 text-primary" /> Expense Forecast
        </h1>
        <p className="text-sm text-muted-foreground">
          Linear regression on your last {data.series.length} months of spending.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <div className="rounded-xl border bg-card p-5">
          <div className="text-xs uppercase tracking-wider text-muted-foreground">
            Predicted next month
          </div>
          <div className="mt-3 text-3xl font-semibold text-primary">
            {formatINR(data.nextMonth)}
          </div>
        </div>
        <div className="rounded-xl border bg-card p-5">
          <div className="text-xs uppercase tracking-wider text-muted-foreground">Model confidence (R²)</div>
          <div className="mt-3 text-3xl font-semibold">{data.confidence}%</div>
        </div>
        <div className="rounded-xl border bg-card p-5">
          <div className="text-xs uppercase tracking-wider text-muted-foreground">Trend</div>
          <div className="mt-3 text-3xl font-semibold">
            {data.series.length >= 2 && data.series.at(-1)!.expense > data.series[0].expense
              ? "↗ Rising"
              : "↘ Falling"}
          </div>
        </div>
      </div>

      <div className="rounded-xl border bg-card p-5">
        <h2 className="mb-4 font-semibold">Monthly spend + projection</h2>
        <div className="h-72">
          <ResponsiveContainer>
            <ComposedChart
              data={[
                ...data.series,
                { month: "next", expense: data.nextMonth, projected: true },
              ]}
            >
              <CartesianGrid stroke="hsl(var(--border))" strokeDasharray="3 3" />
              <XAxis dataKey="month" fontSize={12} tickFormatter={(m) => (m === "next" ? "Next" : m.slice(5))} />
              <YAxis fontSize={12} tickFormatter={(v) => `₹${(v / 1000).toFixed(0)}k`} />
              <Tooltip formatter={(v: number) => formatINR(v)} />
              <Bar dataKey="expense" fill="var(--chart-1)" radius={[4, 4, 0, 0]}>
                {[...data.series, { month: "next", expense: data.nextMonth }].map((d, i) => (
                  <Cell
                    key={i}
                    fill={d.month === "next" ? "var(--primary)" : "var(--chart-1)"}
                  />
                ))}
              </Bar>
              <Line type="monotone" dataKey="expense" stroke="var(--chart-4)" strokeWidth={2} dot={false} />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="rounded-xl border bg-card p-5">
        <h2 className="mb-4 flex items-center gap-2 font-semibold">
          <Sparkles className="h-4 w-4 text-primary" />
          Next-month projection by category
        </h2>
        <div className="space-y-3">
          {data.byCategory.map((c) => (
            <div key={c.category}>
              <div className="mb-1 flex items-center justify-between text-sm">
                <span className="font-medium">{c.category}</span>
                <span>{formatINR(c.predicted)}</span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full rounded-full"
                  style={{
                    width: `${Math.min(100, (c.predicted / (data.byCategory[0]?.predicted || 1)) * 100)}%`,
                    backgroundColor: CATEGORY_COLORS[c.category] ?? "#94a3b8",
                  }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}