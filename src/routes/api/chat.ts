import { createLovableAiGatewayProvider } from "@/lib/ai-gateway.server";
import { createFileRoute } from "@tanstack/react-router";
import { convertToModelMessages, streamText, type UIMessage } from "ai";
import { createClient } from "@supabase/supabase-js";

export const Route = createFileRoute("/api/chat")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const authHeader = request.headers.get("authorization") ?? "";
        const token = authHeader.replace(/^Bearer\s+/i, "").trim();
        if (!token) return new Response("Unauthorized", { status: 401 });

        const supabase = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_PUBLISHABLE_KEY!, {
          global: { headers: { Authorization: `Bearer ${token}` } },
          auth: { persistSession: false, autoRefreshToken: false },
        });
        const { data: userData, error: userErr } = await supabase.auth.getUser(token);
        if (userErr || !userData?.user) return new Response("Unauthorized", { status: 401 });
        const userId = userData.user.id;

        const body = (await request.json()) as { messages?: UIMessage[] };
        if (!Array.isArray(body.messages)) return new Response("Bad request", { status: 400 });

        // Build finance context
        const { data: txns } = await supabase
          .from("transactions")
          .select("txn_date, description, amount, txn_type, category")
          .eq("user_id", userId)
          .order("txn_date", { ascending: false })
          .limit(300);

        const totals = { income: 0, expense: 0 };
        const byCat: Record<string, number> = {};
        for (const t of txns ?? []) {
          const amt = Number(t.amount);
          if (t.txn_type === "Income") totals.income += amt;
          else {
            totals.expense += amt;
            byCat[t.category] = (byCat[t.category] ?? 0) + amt;
          }
        }
        const topCats = Object.entries(byCat)
          .sort((a, b) => b[1] - a[1])
          .slice(0, 8)
          .map(([c, v]) => `${c}: ₹${Math.round(v).toLocaleString("en-IN")}`)
          .join(", ");

        const { data: budgets } = await supabase
          .from("budgets")
          .select("category, monthly_limit")
          .eq("user_id", userId);

        const systemPrompt = `You are the AI Personal Finance Advisor for this user's app. Be concise, actionable, warm, and specific to Indian retail context (INR, Indian merchants). Use short markdown with bullet points and bold amounts.

USER FINANCIAL CONTEXT (last ~300 transactions):
- Total income: ₹${Math.round(totals.income).toLocaleString("en-IN")}
- Total expense: ₹${Math.round(totals.expense).toLocaleString("en-IN")}
- Net savings: ₹${Math.round(totals.income - totals.expense).toLocaleString("en-IN")}
- Top expense categories: ${topCats || "none yet"}
- Active budgets: ${(budgets ?? []).map((b) => `${b.category} ₹${b.monthly_limit}`).join(", ") || "none"}

When suggesting savings, cite specific categories and rupee amounts. Never invent numbers not derivable from the context.`;

        const key = process.env.LOVABLE_API_KEY;
        if (!key) return new Response("Missing LOVABLE_API_KEY", { status: 500 });

        const gateway = createLovableAiGatewayProvider(key);
        const result = streamText({
          model: gateway("google/gemini-3-flash-preview"),
          system: systemPrompt,
          messages: await convertToModelMessages(body.messages),
          onFinish: async ({ text }) => {
            const last = body.messages![body.messages!.length - 1];
            const userText = last?.parts
              ?.map((p) => (p.type === "text" ? p.text : ""))
              .join("")
              .trim();
            if (userText) {
              await supabase.from("chat_messages").insert([
                { user_id: userId, role: "user", content: userText },
                { user_id: userId, role: "assistant", content: text },
              ]);
            }
          },
        });

        return result.toUIMessageStreamResponse({ originalMessages: body.messages });
      },
    },
  },
});