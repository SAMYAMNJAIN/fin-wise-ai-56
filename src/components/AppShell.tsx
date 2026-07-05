import { Link, Outlet, useLocation, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type ReactNode } from "react";
import {
  LayoutDashboard,
  Receipt,
  Wallet,
  Sparkles,
  LineChart as LineChartIcon,
  ShieldAlert,
  Upload,
  User,
  LogOut,
  Menu,
  X,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

const NAV = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/transactions", label: "Transactions", icon: Receipt },
  { to: "/budgets", label: "Budgets", icon: Wallet },
  { to: "/advisor", label: "AI Advisor", icon: Sparkles },
  { to: "/predictions", label: "Forecast", icon: LineChartIcon },
  { to: "/alerts", label: "Fraud Alerts", icon: ShieldAlert },
  { to: "/upload", label: "Import", icon: Upload },
  { to: "/profile", label: "Profile", icon: User },
] as const;

export function AppShell({ children }: { children?: ReactNode }) {
  const [open, setOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const [email, setEmail] = useState<string | null>(null);

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => setEmail(data.user?.email ?? null));
  }, []);

  useEffect(() => setOpen(false), [location.pathname]);

  const signOut = async () => {
    await supabase.auth.signOut();
    toast.success("Signed out");
    navigate({ to: "/auth" });
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Mobile top bar */}
      <div className="sticky top-0 z-40 flex items-center justify-between border-b bg-background/95 px-4 py-3 backdrop-blur md:hidden">
        <Link to="/dashboard" className="flex items-center gap-2 font-semibold">
          <span className="grid h-7 w-7 place-items-center rounded-md bg-primary text-primary-foreground">₹</span>
          Finlytic
        </Link>
        <button onClick={() => setOpen((o) => !o)} className="rounded-md border p-2">
          {open ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
        </button>
      </div>

      <div className="flex">
        <aside
          className={`${open ? "block" : "hidden"} fixed inset-x-0 top-[57px] z-30 max-h-[calc(100vh-57px)] overflow-y-auto border-b bg-sidebar p-4 md:sticky md:top-0 md:z-auto md:block md:h-screen md:w-64 md:shrink-0 md:border-b-0 md:border-r`}
        >
          <Link to="/dashboard" className="mb-6 hidden items-center gap-2 px-2 text-lg font-semibold md:flex">
            <span className="grid h-9 w-9 place-items-center rounded-lg bg-primary text-primary-foreground">₹</span>
            Finlytic
          </Link>
          <nav className="space-y-1">
            {NAV.map((item) => {
              const active = location.pathname === item.to;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className={`flex items-center gap-3 rounded-md px-3 py-2 text-sm transition ${
                    active
                      ? "bg-sidebar-accent text-sidebar-accent-foreground font-medium"
                      : "text-sidebar-foreground hover:bg-sidebar-accent/60"
                  }`}
                >
                  <item.icon className="h-4 w-4" />
                  {item.label}
                </Link>
              );
            })}
          </nav>
          <div className="mt-8 border-t pt-4">
            <div className="mb-2 truncate px-3 text-xs text-muted-foreground">{email}</div>
            <Button
              variant="ghost"
              className="w-full justify-start gap-3 text-sidebar-foreground"
              onClick={signOut}
            >
              <LogOut className="h-4 w-4" /> Sign out
            </Button>
          </div>
        </aside>

        <main className="min-w-0 flex-1 p-4 md:p-8">{children ?? <Outlet />}</main>
      </div>
    </div>
  );
}