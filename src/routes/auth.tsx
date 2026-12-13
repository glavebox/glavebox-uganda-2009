import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { btnPrimary, inputCls, panel } from "@/components/site/Empty";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Sign in or register — Glavebox" },
      { name: "description", content: "Sign in to your Glavebox account or create one." },
      { property: "og:title", content: "Sign in — Glavebox" },
      { property: "og:description", content: "Sign in to your Glavebox account." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

type Mode = "signin" | "signup" | "forgot";

function AuthPage() {
  const [mode, setMode] = useState<Mode>("signin");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState<string | null>(null);
  const { user } = useAuth();
  const navigate = useNavigate();
  useEffect(() => { if (user) navigate({ to: "/account", replace: true }); }, [user, navigate]);

  const onSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const email = String(f.get("email") ?? "").trim();
    const password = String(f.get("password") ?? "");
    setBusy(true);
    try {
      if (mode === "signin") {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        toast.success("Welcome back");
      } else if (mode === "signup") {
        const full_name = String(f.get("full_name") ?? "").trim();
        const phone = String(f.get("phone") ?? "").trim();
        const { data, error } = await supabase.auth.signUp({
          email, password,
          options: { emailRedirectTo: window.location.origin, data: { full_name, phone } },
        });
        if (error) throw error;
        if (!data.session) setSent(`We sent a confirmation link to ${email}. Open it to activate your account.`);
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/reset-password` });
        if (error) throw error;
        setSent(`If an account exists for ${email}, a reset link is on its way.`);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-md py-6">
      <div className={`${panel} animate-rise`}>
        <h1 className="text-2xl font-extrabold">{mode === "signin" ? "Sign in" : mode === "signup" ? "Create your account" : "Reset your password"}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{mode === "signup" ? "Save your cart, track orders and manage addresses." : mode === "forgot" ? "Enter your email and we'll send a reset link." : "Welcome back to Glavebox."}</p>
        {sent ? (
          <div className="mt-6 rounded-xl bg-success/10 p-4 text-sm text-success">{sent}</div>
        ) : (
          <form onSubmit={onSubmit} className="mt-6 grid gap-3">
            {mode === "signup" && (
              <>
                <label className="grid gap-1 text-sm font-semibold">Full name<input name="full_name" required maxLength={120} className={inputCls} /></label>
                <label className="grid gap-1 text-sm font-semibold">Phone number<input name="phone" required placeholder="07XX XXX XXX" pattern="\+?[0-9 ]{9,16}" className={inputCls} /></label>
              </>
            )}
            <label className="grid gap-1 text-sm font-semibold">Email<input name="email" type="email" required autoComplete="email" className={inputCls} /></label>
            {mode !== "forgot" && <label className="grid gap-1 text-sm font-semibold">Password<input name="password" type="password" required minLength={8} autoComplete={mode === "signup" ? "new-password" : "current-password"} className={inputCls} /></label>}
            <button disabled={busy} className={`${btnPrimary} mt-2`}>{busy ? "Please wait…" : mode === "signin" ? "Sign in" : mode === "signup" ? "Create account" : "Send reset link"}</button>
          </form>
        )}
        <div className="mt-5 flex flex-wrap justify-between gap-2 text-sm">
          {mode !== "signin" ? <button onClick={() => { setMode("signin"); setSent(null); }} className="font-semibold text-brand-blue">Back to sign in</button>
            : <button onClick={() => setMode("forgot")} className="font-semibold text-muted-foreground">Forgot password?</button>}
          {mode !== "signup" && <button onClick={() => { setMode("signup"); setSent(null); }} className="font-semibold text-brand-blue">Create an account</button>}
        </div>
      </div>
      <p className="mt-4 text-center text-xs text-muted-foreground">By continuing you agree to our <Link to="/returns" className="underline">policies</Link>.</p>
    </div>
  );
}
