import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { runAnomalyDetection } from "@/lib/finance.functions";
import { formatINR, formatDate } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { ShieldAlert, RefreshCw, Loader2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";

export const Route = createFileRoute("/_authenticated/alerts")({
  head: () => ({ meta: [{ title: "Fraud Alerts — Finlytic" }] }),
  component: AlertsPage,
});

function AlertsPage() {
  const qc = useQueryClient();
  const run = useServerFn(runAnomalyDetection);
  const [result, setResult] = useState<Awaited<ReturnType<typeof run>> | null>(null);

  const scan = useMutation({
    mutationFn: () => run({}),
    onSuccess: (r) => {
      setResult(r);
      qc.invalidateQueries({ queryKey: ["txns"] });
    },
  });

  useEffect(() => {
    scan.mutate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2 text-3xl font-semibold tracking-tight">
            <ShieldAlert className="h-6 w-6 text-primary" /> Fraud & Anomaly Alerts
          </h1>
          <p className="text-sm text-muted-foreground">
            Statistical z-score detection: any expense &gt; 2.5σ above your usual for its category.
          </p>
        </div>
        <Button onClick={() => scan.mutate()} disabled={scan.isPending} variant="outline">
          {scan.isPending ? (
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          ) : (
            <RefreshCw className="mr-2 h-4 w-4" />
          )}
          Re-scan
        </Button>
      </div>

      {result && (
        <div className="rounded-xl border bg-card p-5">
          <div className="text-xs uppercase tracking-wider text-muted-foreground">
            Anomalies detected
          </div>
          <div className="mt-2 text-3xl font-semibold">
            {result.count}
            <span className="ml-2 text-sm font-normal text-muted-foreground">
              flagged transactions
            </span>
          </div>
        </div>
      )}

      <div className="space-y-3">
        {result?.anomalies.length === 0 && (
          <div className="rounded-xl border bg-card p-6 text-sm text-muted-foreground">
            All clear — no unusual activity detected.
          </div>
        )}
        {result?.anomalies.map((a) => (
          <div key={a.id} className="rounded-xl border bg-card p-4">
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-semibold">{a.description}</span>
                  <Badge variant="destructive" className="text-[10px]">
                    {a.z}σ
                  </Badge>
                </div>
                <div className="mt-1 text-xs text-muted-foreground">
                  {formatDate(a.txn_date)} · {a.category}
                </div>
                <div className="mt-2 text-sm text-muted-foreground">{a.reason}</div>
              </div>
              <div className="text-lg font-semibold text-destructive">
                {formatINR(a.amount)}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}