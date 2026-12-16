import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { AlertCircle, CheckCircle2, Eye, EyeOff, MailCheck, RefreshCw } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { notifyWelcomeOrPasswordEmail } from "@/lib/admin.functions";
import { btnGhost, btnPrimary, inputCls, panel } from "@/components/site/Empty";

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
  const [resending, setResending] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [sent, setSent] = useState<string | null>(null);
  const [pendingVerificationEmail, setPendingVerificationEmail] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const { user } = useAuth();
  const navigate = useNavigate();
  const notifyWelcome = useServerFn(notifyWelcomeOrPasswordEmail);

  useEffect(() => {
    if (user) navigate({ to: "/account", replace: true });
  }, [user, navigate]);

  const switchMode = (next: Mode) => {
    setMode(next);
    setSent(null);
    setPendingVerificationEmail(null);
    setFormError(null);
    setShowPassword(false);
  };

  const onSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const email = String(f.get("email") ?? "").trim();
    const password = String(f.get("password") ?? "");
    setBusy(true);
    setFormError(null);
    try {
      if (mode === "signin") {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        toast.success("Welcome back");
      } else if (mode === "signup") {
        const full_name = String(f.get("full_name") ?? "").trim();
        const phone = String(f.get("phone") ?? "").trim();
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: `${window.location.origin}/auth`, data: { full_name, phone } },
        });
        if (error) throw error;
        if (data.session) {
          void notifyWelcome({ data: { type: "welcome_verification", name: full_name } }).catch(() => {});
          toast.success("Account created — welcome to Glavebox!");
        } else {
          setPendingVerificationEmail(email);
          setSent(`We sent a confirmation link to ${email}. Open it to activate your account.`);
        }
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: `${window.location.origin}/reset-password`,
        });
        if (error) throw error;
        setSent(`If an account exists for ${email}, a reset link is on its way.`);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Something went wrong";
      setFormError(msg);
      toast.error(msg);
    } finally {
      setBusy(false);
    }
  };

  const handleResendVerification = async () => {
    if (!pendingVerificationEmail || resending) return;
    setResending(true);
    setFormError(null);
    try {
      const { error } = await supabase.auth.resend({
        type: "signup",
        email: pendingVerificationEmail,
        options: { emailRedirectTo: `${window.location.origin}/auth` },
      });
      if (error) throw error;
      toast.success(`Verification email resent to ${pendingVerificationEmail}`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Couldn't resend confirmation link";
      setFormError(msg);
      toast.error(msg);
    } finally {
      setResending(false);
    }
  };

  return (
    <div className="mx-auto max-w-md py-4 sm:py-6">
      <div className={`${panel} animate-rise`}>
        <div className="mb-4 grid grid-cols-2 gap-1 rounded-2xl bg-secondary p-1" role="tablist" aria-label="Account access">
          <button
            type="button"
            role="tab"
            aria-selected={mode === "signin" || mode === "forgot"}
            onClick={() => switchMode("signin")}
            className={`tap-press min-h-11 rounded-xl text-sm font-bold transition ${
              mode !== "signup" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
            }`}
          >
            Sign in
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === "signup"}
            onClick={() => switchMode("signup")}
            className={`tap-press min-h-11 rounded-xl text-sm font-bold transition ${
              mode === "signup" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
            }`}
          >
            Create account
          </button>
        </div>

        <h1 className="text-2xl font-extrabold">
          {mode === "signin" ? "Sign in" : mode === "signup" ? "Create your account" : "Reset your password"}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {mode === "signup"
            ? "Save your cart, track orders and manage addresses."
            : mode === "forgot"
              ? "Enter your email and we'll send a reset link."
              : "Welcome back to Glavebox."}
        </p>

        {formError && (
          <div role="alert" className="mt-4 flex items-start gap-2.5 rounded-xl border border-destructive/30 bg-destructive/10 p-3.5 text-sm text-destructive">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{formError}</span>
          </div>
        )}

        {sent ? (
          <div className="mt-5 grid gap-3">
            <div className="flex items-start gap-3 rounded-2xl border border-success/30 bg-success/10 p-4 text-sm text-success">
              {pendingVerificationEmail ? (
                <MailCheck className="mt-0.5 h-5 w-5 shrink-0" />
              ) : (
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" />
              )}
              <div>
                <p className="font-bold">{pendingVerificationEmail ? "Verify your email" : "Check your inbox"}</p>
                <p className="mt-0.5 leading-relaxed opacity-90">{sent}</p>
              </div>
            </div>
            {pendingVerificationEmail && (
              <button
                type="button"
                disabled={resending}
                onClick={handleResendVerification}
                className={`${btnGhost} tap-press min-h-11 w-full`}
              >
                <RefreshCw className={`h-4 w-4 ${resending ? "animate-spin" : ""}`} />
                {resending ? "Resending confirmation…" : "Resend verification email"}
              </button>
            )}
            <button
              type="button"
              onClick={() => switchMode("signin")}
              className={`${btnPrimary} tap-press min-h-11 w-full`}
            >
              Back to sign in
            </button>
          </div>
        ) : (
          <form onSubmit={onSubmit} className="mt-5 grid gap-3.5">
            {mode === "signup" && (
              <>
                <label className="grid gap-1 text-sm font-semibold">
                  Full name
                  <input name="full_name" required maxLength={120} autoComplete="name" className={inputCls} />
                </label>
                <label className="grid gap-1 text-sm font-semibold">
                  Phone number
                  <input
                    name="phone"
                    required
                    type="tel"
                    autoComplete="tel"
                    placeholder="07XX XXX XXX"
                    pattern="\+?[0-9 ]{9,16}"
                    className={inputCls}
                  />
                </label>
              </>
            )}
            <label className="grid gap-1 text-sm font-semibold">
              Email
              <input name="email" type="email" required autoComplete="email" className={inputCls} />
            </label>
            {mode !== "forgot" && (
              <label className="grid gap-1 text-sm font-semibold">
                Password
                <div className="relative">
                  <input
                    name="password"
                    type={showPassword ? "text" : "password"}
                    required
                    minLength={8}
                    autoComplete={mode === "signup" ? "new-password" : "current-password"}
                    className={`${inputCls} w-full pr-12`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className="tap-press absolute right-1 top-1/2 grid h-11 w-11 -translate-y-1/2 place-items-center rounded-lg text-muted-foreground hover:text-foreground"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </label>
            )}
            <button disabled={busy} className={`${btnPrimary} tap-press mt-1 min-h-12 w-full`}>
              {busy ? "Please wait…" : mode === "signin" ? "Sign in" : mode === "signup" ? "Create account" : "Send reset link"}
            </button>
          </form>
        )}

        <div className="mt-5 flex flex-wrap items-center justify-between gap-2 text-sm">
          {mode !== "signin" ? (
            <button type="button" onClick={() => switchMode("signin")} className="min-h-11 font-semibold text-brand-blue">
              Back to sign in
            </button>
          ) : (
            <button type="button" onClick={() => switchMode("forgot")} className="min-h-11 font-semibold text-muted-foreground hover:text-foreground">
              Forgot password?
            </button>
          )}
          {mode !== "signup" && (
            <button type="button" onClick={() => switchMode("signup")} className="min-h-11 font-semibold text-brand-blue">
              Create an account
            </button>
          )}
        </div>
      </div>
      <p className="mt-4 text-center text-xs text-muted-foreground">
        By continuing you agree to our <Link to="/returns" className="underline">policies</Link>.
      </p>
    </div>
  );
}
