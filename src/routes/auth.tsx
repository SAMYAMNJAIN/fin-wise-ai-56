import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable/index";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Sign in — Finlytic" },
      { name: "description", content: "Sign in or create your Finlytic account." },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) navigate({ to: "/dashboard" });
    });
    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_IN" && session) navigate({ to: "/dashboard" });
    });
    return () => sub.subscription.unsubscribe();
  }, [navigate]);

  const signIn = async () => {
    setLoading(true);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setLoading(false);
    if (error) toast.error(error.message);
    else toast.success("Welcome back");
  };

  const signUp = async () => {
    setLoading(true);
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: window.location.origin,
        data: { full_name: fullName },
      },
    });
    setLoading(false);
    if (error) toast.error(error.message);
    else toast.success("Account created — welcome to Finlytic!");
  };

  const google = async () => {
    const res = await lovable.auth.signInWithOAuth("google", {
      redirect_uri: window.location.origin,
    });
    if (res.error) toast.error(res.error.message ?? "Google sign-in failed");
  };

  return (
    <div className="grid min-h-screen bg-background md:grid-cols-2">
      <div className="hidden md:flex flex-col justify-between bg-primary p-10 text-primary-foreground">
        <Link to="/" className="flex items-center gap-2 text-lg font-semibold">
          <span className="grid h-9 w-9 place-items-center rounded-lg bg-primary-foreground text-primary">
            ₹
          </span>
          Finlytic
        </Link>
        <div>
          <h2 className="text-4xl font-semibold leading-tight">
            Your AI-powered<br />money copilot.
          </h2>
          <p className="mt-4 max-w-sm text-primary-foreground/80">
            Dashboards, forecasts, budgets and fraud alerts — all trained on your own data.
          </p>
        </div>
        <p className="text-xs text-primary-foreground/70">
          10,000+ demo transactions pre-loaded so you can explore instantly.
        </p>
      </div>

      <div className="flex items-center justify-center p-6">
        <div className="w-full max-w-sm">
          <div className="mb-6 md:hidden">
            <Link to="/" className="text-sm text-muted-foreground">← Finlytic</Link>
          </div>
          <Tabs defaultValue="signin">
            <TabsList className="grid grid-cols-2">
              <TabsTrigger value="signin">Sign in</TabsTrigger>
              <TabsTrigger value="signup">Create account</TabsTrigger>
            </TabsList>

            <TabsContent value="signin" className="mt-6 space-y-4">
              <div className="space-y-2">
                <Label htmlFor="email-in">Email</Label>
                <Input id="email-in" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="pw-in">Password</Label>
                <Input id="pw-in" type="password" value={password} onChange={(e) => setPassword(e.target.value)} />
              </div>
              <Button className="w-full" disabled={loading} onClick={signIn}>
                {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Sign in
              </Button>
            </TabsContent>

            <TabsContent value="signup" className="mt-6 space-y-4">
              <div className="space-y-2">
                <Label htmlFor="name-up">Full name</Label>
                <Input id="name-up" value={fullName} onChange={(e) => setFullName(e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="email-up">Email</Label>
                <Input id="email-up" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="pw-up">Password</Label>
                <Input
                  id="pw-up"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                <p className="text-xs text-muted-foreground">Minimum 8 characters.</p>
              </div>
              <Button className="w-full" disabled={loading} onClick={signUp}>
                {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Create account
              </Button>
            </TabsContent>
          </Tabs>

          <div className="relative my-6">
            <div className="absolute inset-0 flex items-center">
              <span className="w-full border-t" />
            </div>
            <div className="relative flex justify-center text-xs uppercase">
              <span className="bg-background px-2 text-muted-foreground">or</span>
            </div>
          </div>

          <Button variant="outline" className="w-full" onClick={google}>
            <svg className="mr-2 h-4 w-4" viewBox="0 0 24 24">
              <path fill="#4285F4" d="M23 12.3c0-.8-.1-1.4-.2-2.1H12v3.9h6.2c-.1 1-.8 2.5-2.3 3.5l-.02.14 3.36 2.6.23.02c2.1-2 3.4-4.8 3.4-8.06Z"/>
              <path fill="#34A853" d="M12 23c3 0 5.6-1 7.5-2.7l-3.6-2.8c-1 .7-2.3 1.2-3.9 1.2-3 0-5.6-2-6.5-4.7l-.13.01-3.5 2.7-.05.13C3.7 20.6 7.5 23 12 23Z"/>
              <path fill="#FBBC05" d="M5.5 14C5.3 13.3 5.2 12.7 5.2 12s.1-1.4.3-2L5.4 9.8 1.9 7.1l-.1.05C1 8.6.6 10.2.6 12s.4 3.4 1.2 4.8L5.5 14Z"/>
              <path fill="#EA4335" d="M12 5.4c2.1 0 3.6.9 4.4 1.7l3.2-3.1C17.6 2.2 15 1 12 1 7.5 1 3.7 3.4 1.9 7.1L5.5 10c.9-2.7 3.5-4.7 6.5-4.7Z"/>
            </svg>
            Continue with Google
          </Button>
        </div>
      </div>
    </div>
  );
}