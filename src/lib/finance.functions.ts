import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

/* ---------- seed ---------- */
export const ensureDemoData = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const { count } = await supabase
      .from("transactions")
      .select("id", { head: true, count: "exact" })
      .eq("user_id", userId);
    if ((count ?? 0) > 0) return { seeded: false, count: count ?? 0 };
    const { data, error } = await supabase.rpc("seed_demo_transactions_for_user", {
      _user_id: userId,
    });
    if (error) throw new Error(error.message);
    return { seeded: true, count: data ?? 0 };
  });

/* ---------- dashboard ---------- */
export const getDashboard = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const { data: txns, error } = await supabase
      .from("transactions")
      .select("id, txn_date, description, amount, txn_type, category, payment_method")
      .eq("user_id", userId)
      .order("txn_date", { ascending: false })
      .limit(2000);
    if (error) throw new Error(error.message);

    const rows = (txns ?? []).map((t) => ({
      ...t,
      amount: Number(t.amount),
    }));

    const income = rows.filter((r) => r.txn_type === "Income").reduce((s, r) => s + r.amount, 0);
    const expense = rows.filter((r) => r.txn_type === "Expense").reduce((s, r) => s + r.amount, 0);

    // Category breakdown (expenses only)
    const byCategory = new Map<string, number>();
    for (const r of rows) {
      if (r.txn_type !== "Expense") continue;
      byCategory.set(r.category, (byCategory.get(r.category) ?? 0) + r.amount);
    }

    // Monthly trend (last 12 months)
    const byMonth = new Map<string, { month: string; income: number; expense: number }>();
    const now = new Date();
    for (let i = 11; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const k = d.toISOString().slice(0, 7);
      byMonth.set(k, { month: k, income: 0, expense: 0 });
    }
    for (const r of rows) {
      const k = new Date(r.txn_date).toISOString().slice(0, 7);
      const b = byMonth.get(k);
      if (!b) continue;
      if (r.txn_type === "Income") b.income += r.amount;
      else b.expense += r.amount;
    }

    // Health score: simple heuristic based on savings rate
    const savingsRate = income > 0 ? (income - expense) / income : 0;
    const healthScore = Math.max(0, Math.min(100, Math.round(50 + savingsRate * 100)));

    return {
      totals: {
        income: Math.round(income),
        expense: Math.round(expense),
        savings: Math.round(income - expense),
        healthScore,
        txnCount: rows.length,
      },
      byCategory: Array.from(byCategory.entries())
        .map(([category, amount]) => ({ category, amount: Math.round(amount) }))
        .sort((a, b) => b.amount - a.amount),
      byMonth: Array.from(byMonth.values()).map((m) => ({
        month: m.month,
        income: Math.round(m.income),
        expense: Math.round(m.expense),
      })),
      recent: rows.slice(0, 8),
    };
  });

/* ---------- transactions list ---------- */
export const listTransactions = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) =>
    z
      .object({
        search: z.string().optional(),
        category: z.string().optional(),
        limit: z.number().optional(),
      })
      .parse(data ?? {}),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    let q = supabase
      .from("transactions")
      .select("*")
      .eq("user_id", userId)
      .order("txn_date", { ascending: false })
      .limit(data.limit ?? 500);
    if (data.search) q = q.ilike("description", `%${data.search}%`);
    if (data.category && data.category !== "all") q = q.eq("category", data.category);
    const { data: rows, error } = await q;
    if (error) throw new Error(error.message);
    return (rows ?? []).map((r) => ({ ...r, amount: Number(r.amount) }));
  });

/* ---------- category update ---------- */
export const updateTransactionCategory = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) =>
    z.object({ id: z.string().uuid(), category: z.string().min(1).max(50) }).parse(data),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { error } = await context.supabase
      .from("transactions")
      .update({ category: data.category })
      .eq("id", data.id)
      .eq("user_id", userId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/* ---------- delete ---------- */
export const deleteTransaction = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => z.object({ id: z.string().uuid() }).parse(data))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { error } = await supabase
      .from("transactions")
      .delete()
      .eq("id", data.id)
      .eq("user_id", userId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/* ---------- budgets ---------- */
export const listBudgets = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const { data: budgets, error } = await supabase
      .from("budgets")
      .select("*")
      .eq("user_id", userId);
    if (error) throw new Error(error.message);

    // compute current month spend per category
    const monthStart = new Date();
    monthStart.setDate(1);
    monthStart.setHours(0, 0, 0, 0);
    const { data: txns } = await supabase
      .from("transactions")
      .select("category, amount")
      .eq("user_id", userId)
      .eq("txn_type", "Expense")
      .gte("txn_date", monthStart.toISOString());

    const spent = new Map<string, number>();
    for (const t of txns ?? []) {
      spent.set(t.category, (spent.get(t.category) ?? 0) + Number(t.amount));
    }

    return (budgets ?? []).map((b) => ({
      ...b,
      monthly_limit: Number(b.monthly_limit),
      spent: Math.round(spent.get(b.category) ?? 0),
    }));
  });

export const upsertBudget = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) =>
    z
      .object({ category: z.string().min(1).max(50), monthly_limit: z.number().positive() })
      .parse(data),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { error } = await supabase
      .from("budgets")
      .upsert(
        { user_id: userId, category: data.category, monthly_limit: data.monthly_limit },
        { onConflict: "user_id,category" },
      );
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const deleteBudget = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => z.object({ id: z.string().uuid() }).parse(data))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { error } = await supabase.from("budgets").delete().eq("id", data.id).eq("user_id", userId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/* ---------- prediction (simple linear regression on monthly expense) ---------- */
export const runPrediction = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const { data: rows, error } = await supabase
      .from("transactions")
      .select("txn_date, amount, txn_type, category")
      .eq("user_id", userId)
      .eq("txn_type", "Expense");
    if (error) throw new Error(error.message);

    const byMonth = new Map<string, number>();
    for (const r of rows ?? []) {
      const k = new Date(r.txn_date).toISOString().slice(0, 7);
      byMonth.set(k, (byMonth.get(k) ?? 0) + Number(r.amount));
    }
    const sorted = Array.from(byMonth.entries()).sort(([a], [b]) => a.localeCompare(b));
    const last12 = sorted.slice(-12);

    // Linear regression on index vs total
    const n = last12.length;
    if (n < 2) {
      return { nextMonth: 0, confidence: 0, series: [], byCategory: [] };
    }
    const xs = last12.map((_, i) => i);
    const ys = last12.map(([, v]) => v);
    const meanX = xs.reduce((a, b) => a + b, 0) / n;
    const meanY = ys.reduce((a, b) => a + b, 0) / n;
    let num = 0,
      den = 0;
    for (let i = 0; i < n; i++) {
      num += (xs[i] - meanX) * (ys[i] - meanY);
      den += (xs[i] - meanX) ** 2;
    }
    const slope = den === 0 ? 0 : num / den;
    const intercept = meanY - slope * meanX;
    const predicted = Math.max(0, slope * n + intercept);

    // R² for confidence
    const ssTot = ys.reduce((s, y) => s + (y - meanY) ** 2, 0);
    const ssRes = ys.reduce((s, y, i) => s + (y - (slope * xs[i] + intercept)) ** 2, 0);
    const r2 = ssTot === 0 ? 0 : 1 - ssRes / ssTot;
    const confidence = Math.max(0, Math.min(1, r2));

    // Category prediction: last-3-month avg per category
    const cats = new Map<string, number[]>();
    for (const r of rows ?? []) {
      const k = new Date(r.txn_date).toISOString().slice(0, 7);
      if (!last12.slice(-3).find(([m]) => m === k)) continue;
      const arr = cats.get(r.category) ?? [];
      arr.push(Number(r.amount));
      cats.set(r.category, arr);
    }
    const byCategory = Array.from(cats.entries())
      .map(([category, arr]) => ({
        category,
        predicted: Math.round(arr.reduce((a, b) => a + b, 0) / 3),
      }))
      .sort((a, b) => b.predicted - a.predicted);

    return {
      nextMonth: Math.round(predicted),
      confidence: Math.round(confidence * 100),
      series: last12.map(([month, v]) => ({ month, expense: Math.round(v) })),
      byCategory,
    };
  });

/* ---------- anomaly detection (per-category z-score) ---------- */
export const runAnomalyDetection = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const { data: rows, error } = await supabase
      .from("transactions")
      .select("id, txn_date, description, amount, category, txn_type")
      .eq("user_id", userId)
      .eq("txn_type", "Expense");
    if (error) throw new Error(error.message);

    // per-category stats
    const stats = new Map<string, { mean: number; std: number; n: number }>();
    const groups = new Map<string, number[]>();
    for (const r of rows ?? []) {
      const arr = groups.get(r.category) ?? [];
      arr.push(Number(r.amount));
      groups.set(r.category, arr);
    }
    for (const [cat, arr] of groups) {
      const mean = arr.reduce((a, b) => a + b, 0) / arr.length;
      const variance = arr.reduce((s, v) => s + (v - mean) ** 2, 0) / arr.length;
      stats.set(cat, { mean, std: Math.sqrt(variance), n: arr.length });
    }

    const anomalies: Array<{
      id: string;
      txn_date: string;
      description: string;
      amount: number;
      category: string;
      z: number;
      reason: string;
    }> = [];

    for (const r of rows ?? []) {
      const s = stats.get(r.category);
      if (!s || s.n < 5 || s.std === 0) continue;
      const z = (Number(r.amount) - s.mean) / s.std;
      if (z > 2.5) {
        anomalies.push({
          id: r.id,
          txn_date: r.txn_date,
          description: r.description,
          amount: Number(r.amount),
          category: r.category,
          z: Math.round(z * 10) / 10,
          reason: `${z.toFixed(1)}σ above your typical ${r.category} spend (avg ${Math.round(s.mean)})`,
        });
      }
    }

    anomalies.sort((a, b) => b.z - a.z);

    // Mark them in DB (best-effort)
    if (anomalies.length > 0) {
      const ids = anomalies.map((a) => a.id);
      await supabase
        .from("transactions")
        .update({ is_anomaly: true })
        .in("id", ids)
        .eq("user_id", userId);
    }

    return { count: anomalies.length, anomalies: anomalies.slice(0, 30) };
  });

/* ---------- profile ---------- */
export const getProfile = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const { data, error } = await supabase.from("profiles").select("*").eq("id", userId).maybeSingle();
    if (error) throw new Error(error.message);
    return data;
  });

export const updateProfile = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) =>
    z
      .object({
        full_name: z.string().max(80).optional(),
        monthly_income: z.number().nonnegative().optional(),
        savings_goal: z.number().nonnegative().optional(),
      })
      .parse(data),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { error } = await supabase.from("profiles").update(data).eq("id", userId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/* ---------- bulk insert (from upload) ---------- */
export const insertTransactions = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) =>
    z
      .object({
        mode: z.enum(["merge", "replace"]),
        rows: z
          .array(
            z.object({
              txn_date: z.string(),
              description: z.string().max(200),
              amount: z.number(),
              txn_type: z.enum(["Income", "Expense"]),
              category: z.string().max(50),
              payment_method: z.string().max(50).optional().nullable(),
              bank_name: z.string().max(50).optional().nullable(),
              city: z.string().max(50).optional().nullable(),
            }),
          )
          .min(1)
          .max(5000),
      })
      .parse(data),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    if (data.mode === "replace") {
      await supabase.from("transactions").delete().eq("user_id", userId);
    }
    const payload = data.rows.map((r) => ({ ...r, user_id: userId, source: "upload" }));
    const { error } = await supabase.from("transactions").insert(payload);
    if (error) throw new Error(error.message);
    return { ok: true, inserted: payload.length };
  });