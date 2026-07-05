import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useMemo, useState } from "react";
import {
  listTransactions,
  updateTransactionCategory,
  deleteTransaction,
} from "@/lib/finance.functions";
import { formatINR, formatDate, CATEGORIES } from "@/lib/format";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Trash2, Search } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/transactions")({
  head: () => ({ meta: [{ title: "Transactions — Finlytic" }] }),
  component: TxnsPage,
});

function TxnsPage() {
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("all");

  const fetchTx = useServerFn(listTransactions);
  const setCat = useServerFn(updateTransactionCategory);
  const del = useServerFn(deleteTransaction);

  const { data, isLoading } = useQuery({
    queryKey: ["txns", search, category],
    queryFn: () => fetchTx({ data: { search, category } }),
  });

  const catMut = useMutation({
    mutationFn: (v: { id: string; category: string }) => setCat({ data: v }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["txns"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
      toast.success("Category updated");
    },
  });

  const delMut = useMutation({
    mutationFn: (id: string) => del({ data: { id } }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["txns"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
      toast.success("Transaction deleted");
    },
  });

  const totals = useMemo(() => {
    const rows = data ?? [];
    let income = 0,
      expense = 0;
    for (const r of rows) {
      if (r.txn_type === "Income") income += Number(r.amount);
      else expense += Number(r.amount);
    }
    return { income, expense, count: rows.length };
  }, [data]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-semibold tracking-tight">Transactions</h1>
        <p className="text-sm text-muted-foreground">
          {totals.count} shown · {formatINR(totals.income)} in · {formatINR(totals.expense)} out
        </p>
      </div>

      <div className="flex flex-col gap-3 md:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search description…"
            className="pl-9"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <Select value={category} onValueChange={setCategory}>
          <SelectTrigger className="w-full md:w-56">
            <SelectValue placeholder="Category" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All categories</SelectItem>
            {CATEGORIES.map((c) => (
              <SelectItem key={c} value={c}>
                {c}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="overflow-hidden rounded-xl border bg-card">
        <div className="hidden grid-cols-[1fr_120px_140px_160px_100px_60px] gap-2 border-b bg-muted/40 px-4 py-2 text-xs uppercase tracking-wider text-muted-foreground md:grid">
          <div>Description</div>
          <div>Date</div>
          <div>Category</div>
          <div>Method</div>
          <div className="text-right">Amount</div>
          <div />
        </div>
        <div className="divide-y">
          {isLoading && <div className="p-6 text-sm text-muted-foreground">Loading…</div>}
          {!isLoading && (data?.length ?? 0) === 0 && (
            <div className="p-6 text-sm text-muted-foreground">No transactions match your filters.</div>
          )}
          {(data ?? []).map((t) => (
            <div
              key={t.id}
              className="grid grid-cols-2 items-center gap-2 px-4 py-3 text-sm md:grid-cols-[1fr_120px_140px_160px_100px_60px]"
            >
              <div className="min-w-0">
                <div className="truncate font-medium">{t.description}</div>
                <div className="text-xs text-muted-foreground md:hidden">{formatDate(t.txn_date)}</div>
                {t.is_anomaly && (
                  <Badge variant="destructive" className="mt-1 text-[10px]">
                    Anomaly
                  </Badge>
                )}
              </div>
              <div className="hidden text-muted-foreground md:block">{formatDate(t.txn_date)}</div>
              <div>
                <Select
                  value={t.category}
                  onValueChange={(v) => catMut.mutate({ id: t.id, category: v })}
                >
                  <SelectTrigger className="h-8 w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {CATEGORIES.map((c) => (
                      <SelectItem key={c} value={c}>
                        {c}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="hidden text-muted-foreground md:block">{t.payment_method ?? "—"}</div>
              <div className="text-right font-semibold">
                <span className={t.txn_type === "Income" ? "text-[color:var(--success)]" : ""}>
                  {t.txn_type === "Income" ? "+" : "−"}
                  {formatINR(Number(t.amount))}
                </span>
              </div>
              <div className="text-right">
                <Button variant="ghost" size="icon" onClick={() => delMut.mutate(t.id)}>
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}