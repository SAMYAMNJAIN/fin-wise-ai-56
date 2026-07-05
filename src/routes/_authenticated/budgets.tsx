import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { deleteBudget, listBudgets, upsertBudget } from "@/lib/finance.functions";
import { formatINR, CATEGORIES } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Trash2, Plus } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/budgets")({
  head: () => ({ meta: [{ title: "Budgets — Finlytic" }] }),
  component: BudgetsPage,
});

function BudgetsPage() {
  const qc = useQueryClient();
  const list = useServerFn(listBudgets);
  const upsert = useServerFn(upsertBudget);
  const del = useServerFn(deleteBudget);

  const [category, setCategory] = useState("Food");
  const [amount, setAmount] = useState("");

  const { data } = useQuery({ queryKey: ["budgets"], queryFn: () => list({}) });

  const addMut = useMutation({
    mutationFn: (v: { category: string; monthly_limit: number }) => upsert({ data: v }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["budgets"] });
      setAmount("");
      toast.success("Budget saved");
    },
  });

  const delMut = useMutation({
    mutationFn: (id: string) => del({ data: { id } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["budgets"] }),
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-semibold tracking-tight">Budgets</h1>
        <p className="text-sm text-muted-foreground">Set monthly spending limits per category.</p>
      </div>

      <div className="rounded-xl border bg-card p-5">
        <div className="grid gap-3 md:grid-cols-[1fr_1fr_auto]">
          <div className="space-y-2">
            <Label>Category</Label>
            <Select value={category} onValueChange={setCategory}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {CATEGORIES.filter((c) => c !== "Salary").map((c) => (
                  <SelectItem key={c} value={c}>
                    {c}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>Monthly limit (₹)</Label>
            <Input
              type="number"
              min={1}
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="e.g. 5000"
            />
          </div>
          <div className="flex items-end">
            <Button
              className="w-full md:w-auto"
              disabled={!amount || Number(amount) <= 0}
              onClick={() =>
                addMut.mutate({ category, monthly_limit: Number(amount) })
              }
            >
              <Plus className="mr-1 h-4 w-4" />
              Save budget
            </Button>
          </div>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {(data ?? []).length === 0 && (
          <div className="rounded-xl border bg-card p-6 text-sm text-muted-foreground md:col-span-2">
            No budgets yet. Add your first above to start tracking.
          </div>
        )}
        {(data ?? []).map((b) => {
          const pct = Math.min(100, (b.spent / b.monthly_limit) * 100);
          const over = b.spent > b.monthly_limit;
          return (
            <div key={b.id} className="rounded-xl border bg-card p-5">
              <div className="flex items-start justify-between">
                <div>
                  <div className="text-sm text-muted-foreground">{b.category}</div>
                  <div className="text-xl font-semibold">
                    {formatINR(b.spent)}{" "}
                    <span className="text-sm font-normal text-muted-foreground">
                      / {formatINR(b.monthly_limit)}
                    </span>
                  </div>
                </div>
                <Button variant="ghost" size="icon" onClick={() => delMut.mutate(b.id)}>
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
              <Progress value={pct} className={`mt-3 ${over ? "[&>div]:bg-destructive" : ""}`} />
              <div className={`mt-2 text-xs ${over ? "text-destructive" : "text-muted-foreground"}`}>
                {over
                  ? `Over by ${formatINR(b.spent - b.monthly_limit)}`
                  : `${formatINR(b.monthly_limit - b.spent)} left this month`}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}