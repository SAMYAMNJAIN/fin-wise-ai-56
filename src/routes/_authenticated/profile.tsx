import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { getProfile, updateProfile } from "@/lib/finance.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";

export const Route = createFileRoute("/_authenticated/profile")({
  head: () => ({ meta: [{ title: "Profile — Finlytic" }] }),
  component: ProfilePage,
});

function ProfilePage() {
  const qc = useQueryClient();
  const get = useServerFn(getProfile);
  const upd = useServerFn(updateProfile);

  const { data } = useQuery({ queryKey: ["profile"], queryFn: () => get({}) });

  const [fullName, setFullName] = useState("");
  const [income, setIncome] = useState("");
  const [goal, setGoal] = useState("");

  useEffect(() => {
    if (!data) return;
    setFullName(data.full_name ?? "");
    setIncome(String(data.monthly_income ?? ""));
    setGoal(String(data.savings_goal ?? ""));
  }, [data]);

  const mut = useMutation({
    mutationFn: () =>
      upd({
        data: {
          full_name: fullName,
          monthly_income: Number(income) || 0,
          savings_goal: Number(goal) || 0,
        },
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["profile"] });
      toast.success("Profile updated");
    },
  });

  return (
    <div className="mx-auto max-w-lg space-y-6">
      <div>
        <h1 className="text-3xl font-semibold tracking-tight">Profile</h1>
        <p className="text-sm text-muted-foreground">
          Setting your income and goal helps the AI advisor give better recommendations.
        </p>
      </div>

      <div className="space-y-4 rounded-xl border bg-card p-6">
        <div className="space-y-2">
          <Label>Full name</Label>
          <Input value={fullName} onChange={(e) => setFullName(e.target.value)} />
        </div>
        <div className="space-y-2">
          <Label>Monthly income (₹)</Label>
          <Input type="number" value={income} onChange={(e) => setIncome(e.target.value)} />
        </div>
        <div className="space-y-2">
          <Label>Monthly savings goal (₹)</Label>
          <Input type="number" value={goal} onChange={(e) => setGoal(e.target.value)} />
        </div>
        <Button className="w-full" onClick={() => mut.mutate()} disabled={mut.isPending}>
          {mut.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          Save changes
        </Button>
      </div>
    </div>
  );
}