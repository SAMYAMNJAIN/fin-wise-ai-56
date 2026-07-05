export function formatINR(n: number | string | null | undefined) {
  const v = typeof n === "string" ? parseFloat(n) : n ?? 0;
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(v || 0);
}

export function formatDate(d: string | Date) {
  const dt = typeof d === "string" ? new Date(d) : d;
  return dt.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export const CATEGORIES = [
  "Food",
  "Shopping",
  "Travel",
  "Medical",
  "Fuel",
  "Education",
  "Entertainment",
  "Bills",
  "Investment",
  "Salary",
  "Transfers",
  "Other",
] as const;

export const CATEGORY_COLORS: Record<string, string> = {
  Food: "hsl(20 90% 55%)",
  Shopping: "hsl(275 70% 55%)",
  Travel: "hsl(210 70% 55%)",
  Medical: "hsl(0 70% 55%)",
  Fuel: "hsl(45 90% 50%)",
  Education: "hsl(180 60% 45%)",
  Entertainment: "hsl(340 70% 55%)",
  Bills: "hsl(250 30% 55%)",
  Investment: "hsl(155 60% 40%)",
  Salary: "hsl(155 70% 45%)",
  Transfers: "hsl(260 20% 60%)",
  Other: "hsl(230 15% 60%)",
};