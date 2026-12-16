import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Lock, LogOut, ShieldAlert, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { Brand } from "@/components/site/Brand";
import { ThemeToggle } from "@/components/site/ThemeToggle";
import { btnGhost, btnPrimary, inputCls, panel } from "@/components/site/Empty";
import { claimFirstSuperAdmin, recordAdminAudit } from "@/lib/admin.functions";

export function AdminAuthGate({ children }: { children: ReactNode }) {
  const { user, loading, isStaff } = useAuth();
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [passcode, setPasscode] = useState("");
  const claimAdminFn = useServerFn(claimFirstSuperAdmin);
  const auditFn = useServerFn(recordAdminAudit);

  const adminExists = useQuery({
    queryKey: ["admin-exists-gate"],
    queryFn: async () => (await supabase.rpc("admin_exists")).data ?? true,
  });

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-muted border-t-brand-red" />
      </div>
    );
  }

  // Authenticated & authorized administrator/staff
  if (user && isStaff) {
    return <>{children}</>;
  }

  // Signed in as non-admin customer -> explicit Access Denied + option to switch or initialize first admin
  if (user && !isStaff) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-background px-4 py-12">
        <div className="mb-6 flex items-center gap-4">
          <Brand />
          <ThemeToggle />
        </div>
        <div className={`${panel} w-full max-w-md text-center`}>
          <div className="mx-auto mb-4 grid h-14 w-14 place-items-center rounded-2xl bg-destructive/10 text-destructive">
            <ShieldAlert className="h-7 w-7" />
          </div>
          <h1 className="text-xl font-extrabold">Operations Access Restricted</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Signed in as <b>{user.email}</b>, which does not have administrator permissions for the Glavebox Operations Portal.
          </p>

          {adminExists.data === false && (
            <form
              className="mt-5 grid gap-3 rounded-2xl border border-brand-blue/30 bg-brand-blue/5 p-4 text-left"
              onSubmit={async (e) => {
                e.preventDefault();
                setBusy(true);
                try {
                  const res = await claimAdminFn({ data: { passcode: passcode || undefined } });
                  if (!res.ok) {
                    toast.error(res.error ?? "Unable to initialize administrator");
                  } else {
                    toast.success("Initial administrator account activated");
                    await qc.invalidateQueries();
                  }
                } catch (err) {
                  toast.error(err instanceof Error ? err.message : "Initialization failed");
                } finally {
                  setBusy(false);
                }
              }}
            >
              <div className="flex items-center gap-2 text-sm font-bold text-brand-blue">
                <ShieldCheck className="h-4 w-4" /> First-run Administrator Setup
              </div>
              <p className="text-xs text-muted-foreground">
                No administrator exists yet. Claim initial administrator access for this account (enter setup passcode if configured in environment secrets).
              </p>
              <input
                type="password"
                value={passcode}
                onChange={(e) => setPasscode(e.target.value)}
                placeholder="Setup passcode (if configured)"
                className={inputCls}
              />
              <button disabled={busy} className={btnPrimary}>
                {busy ? "Activating…" : "Activate Administrator"}
              </button>
            </form>
          )}

          <div className="mt-6 flex flex-wrap justify-center gap-2">
            <button
              onClick={async () => {
                await supabase.auth.signOut();
                await qc.clear();
              }}
              className={btnGhost}
            >
              <LogOut className="h-4 w-4" /> Switch account
            </button>
            <Link to="/" className={btnPrimary}>
              Return to storefront
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // Unauthenticated -> Dedicated Admin Login Screen (no public signup)
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background px-4 py-12">
      <div className="mb-6 flex items-center gap-4">
        <Brand />
        <ThemeToggle />
      </div>
      <div className={`${panel} w-full max-w-md`}>
        <div className="mb-5 flex items-center gap-3">
          <div className="grid h-11 w-11 place-items-center rounded-xl bg-navy text-white">
            <Lock className="h-5 w-5" />
          </div>
          <div>
            <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-brand-red">Private Operations</span>
            <h1 className="text-xl font-extrabold tracking-tight">Glavebox Admin Sign In</h1>
          </div>
        </div>
        <p className="mb-5 text-sm text-muted-foreground">
          Authorized Glavebox administrators and operations managers only. Public registration is disabled.
        </p>
        <form
          className="grid gap-3"
          onSubmit={async (e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            const email = String(f.get("email") ?? "").trim();
            const password = String(f.get("password") ?? "");
            setBusy(true);
            try {
              const { error } = await supabase.auth.signInWithPassword({ email, password });
              if (error) throw error;
              await qc.invalidateQueries();
              await auditFn({ data: { action: "admin_login", entity: "auth", summary: `Admin sign-in attempt: ${email}` } }).catch(() => {});
              toast.success("Signed in — verifying permissions…");
            } catch (err) {
              toast.error(err instanceof Error ? err.message : "Sign in failed");
            } finally {
              setBusy(false);
            }
          }}
        >
          <label className="grid gap-1 text-sm font-semibold">
            Work email
            <input name="email" type="email" required autoComplete="email" placeholder="admin@glavebox.com" className={inputCls} />
          </label>
          <label className="grid gap-1 text-sm font-semibold">
            Password
            <input name="password" type="password" required minLength={8} autoComplete="current-password" className={inputCls} />
          </label>
          <button disabled={busy} className={`${btnPrimary} mt-2`}>
            {busy ? "Signing in…" : "Sign in to Operations"}
          </button>
        </form>
        <div className="mt-5 flex items-center justify-between border-t pt-4 text-xs text-muted-foreground">
          <span>New admins must be invited by a Super Admin.</span>
          <Link to="/" className="font-semibold text-foreground hover:text-brand-red">
            Storefront →
          </Link>
        </div>
      </div>
    </div>
  );
}
