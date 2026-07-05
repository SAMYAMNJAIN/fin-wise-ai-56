import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import * as XLSX from "xlsx";
import { insertTransactions } from "@/lib/finance.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Upload as UploadIcon, CheckCircle2, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { CATEGORIES } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/upload")({
  head: () => ({ meta: [{ title: "Import — Finlytic" }] }),
  component: UploadPage,
});

type Row = {
  txn_date: string;
  description: string;
  amount: number;
  txn_type: "Income" | "Expense";
  category: string;
  payment_method?: string | null;
  bank_name?: string | null;
  city?: string | null;
};

const KEY_ALIASES: Record<string, keyof Row> = {
  date: "txn_date",
  txn_date: "txn_date",
  transaction_date: "txn_date",
  description: "description",
  narration: "description",
  particulars: "description",
  amount: "amount",
  value: "amount",
  type: "txn_type",
  transaction_type: "txn_type",
  category: "category",
  payment_method: "payment_method",
  method: "payment_method",
  bank_name: "bank_name",
  bank: "bank_name",
  city: "city",
};

function autoCategorize(desc: string): string {
  const d = desc.toLowerCase();
  if (/amazon|flipkart|myntra|ajio|reliance|shopping|mall/.test(d)) return "Shopping";
  if (/swiggy|zomato|kfc|domino|mcdonald|cafe|coffee|starbucks|food/.test(d)) return "Food";
  if (/uber|ola|rapido|irctc|makemytrip|flight|train/.test(d)) return "Travel";
  if (/1mg|apollo|medplus|practo|pharm|hospital|medical/.test(d)) return "Medical";
  if (/petrol|fuel|indianoil|shell|hp\b|bharat pet/.test(d)) return "Fuel";
  if (/course|udemy|coursera|nptel|upgrad|edu|school|college/.test(d)) return "Education";
  if (/netflix|spotify|prime|hotstar|movie|bookmyshow|pvr/.test(d)) return "Entertainment";
  if (/airtel|jio|electricity|bescom|water|gas|internet|bill|recharge/.test(d)) return "Bills";
  if (/zerodha|groww|upstox|mutual|sip|stock|invest/.test(d)) return "Investment";
  if (/salary|payroll|freelance|bonus|dividend|interest/.test(d)) return "Salary";
  return "Other";
}

function normalize(raw: Record<string, unknown>[]): Row[] {
  const out: Row[] = [];
  for (const r of raw) {
    const mapped: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(r)) {
      const key = KEY_ALIASES[k.toLowerCase().trim().replace(/\s+/g, "_")];
      if (key) mapped[key] = v;
    }
    if (!mapped.txn_date || !mapped.description || mapped.amount == null) continue;

    const dateVal = mapped.txn_date;
    let iso: string;
    if (dateVal instanceof Date) iso = dateVal.toISOString();
    else {
      const d = new Date(String(dateVal));
      if (isNaN(d.getTime())) continue;
      iso = d.toISOString();
    }

    const amountNum = Math.abs(Number(mapped.amount));
    if (!isFinite(amountNum) || amountNum <= 0) continue;

    const typeRaw = String(mapped.txn_type ?? "").toLowerCase();
    const txn_type: "Income" | "Expense" =
      typeRaw === "income" || typeRaw === "credit" || Number(mapped.amount) > 0 && typeRaw === ""
        ? "Income"
        : "Expense";

    // if amount original was negative -> expense
    const finalType: "Income" | "Expense" =
      Number(mapped.amount) < 0 ? "Expense" : txn_type;

    const description = String(mapped.description).slice(0, 200);
    let category = String(mapped.category ?? "").trim();
    if (!category || !CATEGORIES.includes(category as (typeof CATEGORIES)[number])) {
      category = autoCategorize(description);
    }

    out.push({
      txn_date: iso,
      description,
      amount: amountNum,
      txn_type: finalType,
      category,
      payment_method: mapped.payment_method ? String(mapped.payment_method) : null,
      bank_name: mapped.bank_name ? String(mapped.bank_name) : null,
      city: mapped.city ? String(mapped.city) : null,
    });
  }
  return out;
}

function UploadPage() {
  const qc = useQueryClient();
  const insert = useServerFn(insertTransactions);
  const [rows, setRows] = useState<Row[]>([]);
  const [mode, setMode] = useState<"merge" | "replace">("merge");
  const [fileName, setFileName] = useState<string>("");

  const importMut = useMutation({
    mutationFn: () => insert({ data: { mode, rows } }),
    onSuccess: (r) => {
      qc.invalidateQueries();
      toast.success(`Imported ${r.inserted} transactions`);
      setRows([]);
      setFileName("");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const onFile = async (file: File) => {
    setFileName(file.name);
    const buf = await file.arrayBuffer();
    const wb = XLSX.read(buf, { cellDates: true });
    const ws = wb.Sheets[wb.SheetNames[0]];
    const json = XLSX.utils.sheet_to_json<Record<string, unknown>>(ws);
    const normalized = normalize(json);
    if (normalized.length === 0) {
      toast.error("Couldn't detect any rows. Expected columns: date, description, amount, type, category.");
      return;
    }
    if (normalized.length > 5000) {
      toast.warning(`Only importing the first 5,000 of ${normalized.length} rows.`);
      setRows(normalized.slice(0, 5000));
    } else {
      setRows(normalized);
    }
    toast.success(`${normalized.length} rows parsed and ready to import.`);
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-3xl font-semibold tracking-tight">
          <UploadIcon className="h-6 w-6 text-primary" /> Import Transactions
        </h1>
        <p className="text-sm text-muted-foreground">
          CSV or Excel. We'll auto-detect columns and auto-categorize by merchant.
        </p>
      </div>

      <div className="rounded-xl border-2 border-dashed bg-card p-10 text-center">
        <UploadIcon className="mx-auto h-10 w-10 text-muted-foreground" />
        <p className="mt-4 text-sm text-muted-foreground">
          {fileName ? <span className="font-medium text-foreground">{fileName}</span> : "Drop file or browse"}
        </p>
        <div className="mt-4">
          <Label htmlFor="file" className="cursor-pointer">
            <Input
              id="file"
              type="file"
              accept=".csv,.xls,.xlsx"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) onFile(f);
              }}
            />
            <span className="inline-flex items-center rounded-md border bg-background px-4 py-2 text-sm font-medium hover:bg-accent">
              Choose file
            </span>
          </Label>
        </div>
        <p className="mt-4 text-xs text-muted-foreground">
          Expected columns: date, description, amount, type (Income/Expense), category (optional)
        </p>
      </div>

      {rows.length > 0 && (
        <div className="rounded-xl border bg-card p-5">
          <div className="flex items-center gap-2 text-sm">
            <CheckCircle2 className="h-4 w-4 text-[color:var(--success)]" />
            <span>
              <strong>{rows.length}</strong> rows ready.
            </span>
          </div>

          <div className="mt-4">
            <Label className="mb-2 block">Import mode</Label>
            <RadioGroup value={mode} onValueChange={(v) => setMode(v as "merge" | "replace")}>
              <div className="flex items-center gap-2">
                <RadioGroupItem value="merge" id="merge" />
                <Label htmlFor="merge" className="font-normal">
                  Merge — add to existing transactions
                </Label>
              </div>
              <div className="flex items-center gap-2">
                <RadioGroupItem value="replace" id="replace" />
                <Label htmlFor="replace" className="font-normal">
                  Replace — delete existing and import fresh
                </Label>
              </div>
            </RadioGroup>
          </div>

          <Button
            className="mt-6 w-full"
            disabled={importMut.isPending}
            onClick={() => importMut.mutate()}
          >
            {importMut.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Import {rows.length} transactions
          </Button>

          <div className="mt-4 max-h-64 overflow-y-auto rounded-lg border">
            <table className="w-full text-xs">
              <thead className="sticky top-0 bg-muted/50 text-left">
                <tr>
                  <th className="px-3 py-2">Date</th>
                  <th className="px-3 py-2">Description</th>
                  <th className="px-3 py-2">Category</th>
                  <th className="px-3 py-2 text-right">Amount</th>
                </tr>
              </thead>
              <tbody>
                {rows.slice(0, 30).map((r, i) => (
                  <tr key={i} className="border-t">
                    <td className="px-3 py-1.5">{r.txn_date.slice(0, 10)}</td>
                    <td className="px-3 py-1.5">{r.description}</td>
                    <td className="px-3 py-1.5">{r.category}</td>
                    <td className="px-3 py-1.5 text-right">
                      {r.txn_type === "Income" ? "+" : "−"}
                      {r.amount.toLocaleString("en-IN")}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}