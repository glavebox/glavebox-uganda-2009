import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { z } from "zod";
import {
  CheckCircle2,
  Download,
  KeyRound,
  LogOut,
  MailCheck,
  MapPin,
  Package,
  SlidersHorizontal,
  Smartphone,
  Trash2,
  User as UserIcon,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { useTheme, type ThemePref } from "@/hooks/use-theme";
import { usePwa } from "@/hooks/use-pwa";
import { zonesQuery } from "@/lib/catalog";
import { formatUGX } from "@/lib/format";
import { notifyWelcomeOrPasswordEmail } from "@/lib/admin.functions";
import { StatusBadge } from "@/components/site/OrderTimeline";
import { ThemeSegmented } from "@/components/site/ThemeToggle";
import { ErrorRetryCard, PullToRefresh } from "@/components/site/MobileFeedback";
import { Empty, btnPrimary, btnGhost, inputCls, panel } from "@/components/site/Empty";

export const Route = createFileRoute("/_authenticated/account")({
  validateSearch: z.object({ tab: z.string().optional() }),
  head: () => ({ meta: [{ title: "My account — Glavebox" }, { name: "robots", content: "noindex" }] }),
  component: Account,
});

const TABS = [
  { id: "orders", label: "Orders", icon: Package },
  { id: "addresses", label: "Addresses", icon: MapPin },
  { id: "profile", label: "Profile", icon: UserIcon },
  { id: "settings", label: "Settings", icon: SlidersHorizontal },
] as const;

function Account() {
  const { tab = "orders" } = Route.useSearch();
  const { user } = useAuth();
  const qc = useQueryClient();
  const navigate = useNavigate();

  const signOut = async () => {
    await qc.cancelQueries();
    qc.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  };

  const refreshAccount = async () => {
    await Promise.all([
      qc.invalidateQueries({ queryKey: ["orders", "mine"] }),
      qc.invalidateQueries({ queryKey: ["addresses"] }),
      qc.invalidateQueries({ queryKey: ["profile"] }),
      qc.invalidateQueries({ queryKey: ["user-preferences"] }),
    ]);
  };

  const isEmailVerified = Boolean(user?.email_confirmed_at || user?.confirmed_at);

  return (
    <PullToRefresh onRefresh={refreshAccount}>
      <div>
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-3xl font-extrabold tracking-tight">My account</h1>
            <div className="mt-0.5 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
              <span className="truncate">{user?.email}</span>
              {user?.email && (
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold ${
                    isEmailVerified ? "bg-success/10 text-success" : "bg-warning/20 text-foreground"
                  }`}
                >
                  {isEmailVerified ? <CheckCircle2 className="h-3 w-3" /> : <MailCheck className="h-3 w-3" />}
                  {isEmailVerified ? "Verified" : "Pending verification"}
                </span>
              )}
            </div>
          </div>
          <button type="button" onClick={signOut} className={`${btnGhost} tap-press min-h-11`}>
            <LogOut className="h-4 w-4" />Sign out
          </button>
        </div>

        <div className="no-scrollbar mb-5 flex gap-2 overflow-x-auto pb-1">
          {TABS.map(({ id, label, icon: I }) => (
            <Link
              key={id}
              to="."
              search={{ tab: id }}
              className={`tap-press flex min-h-11 shrink-0 items-center gap-2 rounded-full px-4 text-sm font-bold transition ${
                tab === id ? "bg-navy text-white" : "border bg-card hover:bg-secondary"
              }`}
            >
              <I className="h-4 w-4" />
              {label}
            </Link>
          ))}
        </div>

        {tab === "orders" && <Orders />}
        {tab === "addresses" && <Addresses />}
        {tab === "profile" && <Profile />}
        {tab === "settings" && <AccountSettings />}

        <section className={`${panel} mt-6`}>
          <h2 className="mb-3 text-sm font-extrabold uppercase tracking-wider text-muted-foreground">Support & store information</h2>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
            {[
              { to: "/track", label: "Track order" },
              { to: "/help", label: "FAQs & help" },
              { to: "/delivery", label: "Delivery info" },
              { to: "/returns", label: "Returns policy" },
              { to: "/contact", label: "Contact us" },
              { to: "/sellers", label: "Sell on Glavebox" },
            ].map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className="tap-press flex min-h-11 items-center justify-center rounded-xl border bg-secondary/50 px-3 text-center text-xs font-bold transition hover:bg-secondary"
              >
                {item.label}
              </Link>
            ))}
          </div>
        </section>
      </div>
    </PullToRefresh>
  );
}

function Orders() {
  const { user } = useAuth();
  const q = useQuery({
    queryKey: ["orders", "mine", user?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("orders")
        .select("id,order_number,status,total,created_at,order_items(count)")
        .eq("user_id", user!.id)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });
  if (q.isLoading) {
    return (
      <div className="grid gap-3">
        <div className="h-20 animate-pulse rounded-2xl bg-muted" />
        <div className="h-20 animate-pulse rounded-2xl bg-muted" />
      </div>
    );
  }
  if (q.isError) {
    return (
      <ErrorRetryCard
        title="Couldn't load your orders"
        message="Check your connection and retry to fetch your order history."
        onRetry={() => void q.refetch()}
        busy={q.isFetching}
      />
    );
  }
  if (!q.data?.length) {
    return (
      <Empty icon={<Package className="h-7 w-7" />} title="No orders yet" action={<Link to="/shop" className={`${btnPrimary} min-h-11`}>Start shopping</Link>}>
        When you place an order it will appear here with live updates.
      </Empty>
    );
  }
  return (
    <div className={`${panel} divide-y p-0 sm:p-0`}>
      {q.data.map((o) => {
        const count = Array.isArray(o.order_items) && o.order_items[0] && typeof o.order_items[0].count === "number"
          ? o.order_items[0].count
          : null;
        return (
          <Link
            key={o.id}
            to="/orders/$number"
            params={{ number: o.order_number }}
            className="tap-press grid min-h-[68px] grid-cols-[minmax(0,1fr)_auto] items-center gap-3 p-4 transition hover:bg-secondary/60"
          >
            <div className="min-w-0">
              <b className="text-sm sm:text-base">{o.order_number}</b>
              <p className="mt-0.5 text-xs tabular-nums text-muted-foreground">
                {new Date(o.created_at).toLocaleDateString("en-GB", { dateStyle: "medium" })}
                {count != null ? ` · ${count} item${count === 1 ? "" : "s"}` : ""}
                {" · "}
                <span className="font-semibold text-foreground">{formatUGX(o.total)}</span>
              </p>
            </div>
            <StatusBadge status={o.status} />
          </Link>
        );
      })}
    </div>
  );
}

function Addresses() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const zones = useQuery(zonesQuery());
  const q = useQuery({
    queryKey: ["addresses", user?.id],
    queryFn: async () => {
      const { data, error } = await supabase.from("addresses").select("*").order("created_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });
  const [adding, setAdding] = useState(false);

  const save = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    const { error } = await supabase.from("addresses").insert({
      user_id: user!.id,
      label: f["label"] || "Home",
      recipient: f["recipient"] ?? "",
      phone: f["phone"] ?? "",
      zone_id: f["zone_id"] || null,
      area: f["area"] ?? "",
      details: f["details"] ?? "",
      is_default: !q.data?.length,
    });
    if (error) return void toast.error(error.message);
    toast.success("Address saved");
    setAdding(false);
    qc.invalidateQueries({ queryKey: ["addresses"] });
  };
  const remove = async (id: string) => {
    const { error } = await supabase.from("addresses").delete().eq("id", id);
    if (error) return void toast.error(error.message);
    qc.invalidateQueries({ queryKey: ["addresses"] });
    toast("Address removed");
  };
  const makeDefault = async (id: string) => {
    await supabase.from("addresses").update({ is_default: false }).eq("user_id", user!.id);
    const { error } = await supabase.from("addresses").update({ is_default: true }).eq("id", id);
    if (error) return void toast.error(error.message);
    qc.invalidateQueries({ queryKey: ["addresses"] });
    toast.success("Default delivery address updated");
  };

  if (q.isLoading) return <div className="h-40 animate-pulse rounded-2xl bg-muted" />;
  if (q.isError) {
    return (
      <ErrorRetryCard
        title="Couldn't load saved addresses"
        message="Please retry to load your delivery locations."
        onRetry={() => void q.refetch()}
        busy={q.isFetching}
      />
    );
  }

  return (
    <div className="grid gap-4">
      <div className="grid gap-3 sm:grid-cols-2">
        {q.data?.map((a) => (
          <div key={a.id} className={panel}>
            <div className="flex items-start justify-between gap-2">
              <b>
                {a.label}
                {a.is_default && <span className="ml-2 rounded-full bg-success/10 px-2 py-0.5 text-[10px] text-success">Default</span>}
              </b>
              <button
                type="button"
                aria-label="Delete address"
                onClick={() => remove(a.id)}
                className="tap-press grid h-11 w-11 -mr-2 -mt-2 place-items-center rounded-full text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-1 text-sm">{a.recipient} · {a.phone}</p>
            <p className="text-sm text-muted-foreground">{a.area}{a.details ? ` — ${a.details}` : ""}</p>
            <p className="text-xs text-muted-foreground">{zones.data?.find((z) => z.id === a.zone_id)?.name}</p>
            {!a.is_default && (
              <button type="button" onClick={() => makeDefault(a.id)} className="mt-2 inline-flex min-h-11 items-center text-xs font-bold text-brand-blue">
                Make default
              </button>
            )}
          </div>
        ))}
      </div>
      {adding ? (
        <form onSubmit={save} className={`${panel} grid gap-3 sm:grid-cols-2`}>
          <input name="label" placeholder="Label (Home, Work…)" className={inputCls} />
          <input name="recipient" required placeholder="Recipient name" className={inputCls} />
          <input name="phone" required pattern="\+?[0-9 ]{9,16}" placeholder="Phone number" className={inputCls} />
          <select name="zone_id" className={inputCls} aria-label="Delivery area">
            <option value="">Delivery area</option>
            {zones.data?.filter((z) => z.active).map((z) => <option key={z.id} value={z.id}>{z.name}</option>)}
          </select>
          <input name="area" required placeholder="Neighbourhood / street" className={inputCls} />
          <input name="details" placeholder="Directions & landmarks" className={inputCls} />
          <div className="flex gap-2 sm:col-span-2">
            <button className={`${btnPrimary} min-h-11`}>Save address</button>
            <button type="button" onClick={() => setAdding(false)} className={`${btnGhost} min-h-11`}>Cancel</button>
          </div>
        </form>
      ) : (
        <button type="button" onClick={() => setAdding(true)} className={`${btnGhost} min-h-11 justify-self-start`}>
          + Add address
        </button>
      )}
    </div>
  );
}

function Profile() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const notifyPw = useServerFn(notifyWelcomeOrPasswordEmail);
  const p = useQuery({
    queryKey: ["profile", user?.id],
    queryFn: async () => {
      const { data, error } = await supabase.from("profiles").select("*").eq("id", user!.id).maybeSingle();
      if (error) throw error;
      return data;
    },
  });
  const [busy, setBusy] = useState(false);

  if (p.isLoading) return <div className="h-40 animate-pulse rounded-2xl bg-muted" />;
  if (p.isError) {
    return (
      <ErrorRetryCard
        title="Couldn't load your profile"
        message="Retry to fetch your profile details."
        onRetry={() => void p.refetch()}
        busy={p.isFetching}
      />
    );
  }

  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <form
        className={`${panel} grid gap-3`}
        onSubmit={async (e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          setBusy(true);
          const { error } = await supabase
            .from("profiles")
            .update({
              full_name: String(f.get("full_name") ?? "").slice(0, 120),
              phone: String(f.get("phone") ?? "").slice(0, 20),
              updated_at: new Date().toISOString(),
            })
            .eq("id", user!.id);
          setBusy(false);
          if (error) return void toast.error(error.message);
          toast.success("Profile updated");
          qc.invalidateQueries({ queryKey: ["profile"] });
        }}
      >
        <h2 className="text-lg font-extrabold">Your details</h2>
        <label className="grid gap-1 text-sm font-semibold">
          Full name
          <input name="full_name" defaultValue={p.data?.full_name} className={inputCls} />
        </label>
        <label className="grid gap-1 text-sm font-semibold">
          Phone
          <input name="phone" defaultValue={p.data?.phone} pattern="\+?[0-9 ]{9,16}" className={inputCls} />
        </label>
        <button disabled={busy} className={`${btnPrimary} min-h-11 justify-self-start`}>
          {busy ? "Saving…" : "Save changes"}
        </button>
      </form>
      <form
        className={`${panel} grid gap-3`}
        onSubmit={async (e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          const { error } = await supabase.auth.updateUser({
            password: String(f.get("password")),
            current_password: String(f.get("current")),
          } as { password: string });
          if (error) return void toast.error(error.message);
          void notifyPw({ data: { type: "password_changed", name: p.data?.full_name } }).catch(() => {});
          toast.success("Password changed");
          e.currentTarget.reset();
        }}
      >
        <h2 className="text-lg font-extrabold">Change password</h2>
        <input name="current" type="password" required placeholder="Current password" aria-label="Current password" className={inputCls} />
        <input name="password" type="password" required minLength={8} placeholder="New password" aria-label="New password" className={inputCls} />
        <button className={`${btnGhost} min-h-11 justify-self-start`}>Update password</button>
      </form>
    </div>
  );
}

type PrefsRecord = {
  theme: ThemePref;
  currency: string;
  order_sms: boolean;
  marketing_emails: boolean;
};

function AccountSettings() {
  const { user } = useAuth();
  const { pref: localTheme, setPref: setLocalTheme } = useTheme();
  const { isStandalone, isInstalled, openInstallDialog } = usePwa();
  const qc = useQueryClient();

  const prefsQuery = useQuery({
    queryKey: ["user-preferences", user?.id],
    queryFn: async (): Promise<{ row: PrefsRecord | null; tableAvailable: boolean }> => {
      try {
        const { data, error } = await supabase
          .from("user_preferences" as never)
          .select("theme,currency,order_sms,marketing_emails")
          .eq("user_id", user!.id)
          .maybeSingle();
        if (error) {
          const msg = error.message?.toLowerCase() ?? "";
          if (msg.includes("does not exist") || msg.includes("schema cache") || error.code === "42P01") {
            return { row: null, tableAvailable: false };
          }
          throw error;
        }
        const rec = data as Partial<PrefsRecord> | null;
        return {
          tableAvailable: true,
          row: rec
            ? {
                theme: (rec.theme === "light" || rec.theme === "dark" || rec.theme === "system" ? rec.theme : localTheme),
                currency: rec.currency || "UGX",
                order_sms: rec.order_sms ?? true,
                marketing_emails: rec.marketing_emails ?? true,
              }
            : null,
        };
      } catch {
        return { row: null, tableAvailable: false };
      }
    },
  });

  const [orderSms, setOrderSms] = useState(true);
  const [marketingEmails, setMarketingEmails] = useState(true);
  const [saving, setSaving] = useState(false);
  const [resetSending, setResetSending] = useState(false);

  useEffect(() => {
    const r = prefsQuery.data?.row;
    if (!r) return;
    setOrderSms(r.order_sms);
    setMarketingEmails(r.marketing_emails);
    if (r.theme !== localTheme) setLocalTheme(r.theme);
  }, [prefsQuery.data]); // eslint-disable-line react-hooks/exhaustive-deps

  const savePreferences = async (next?: Partial<PrefsRecord>) => {
    if (!user) return;
    const payload = {
      user_id: user.id,
      theme: next?.theme ?? localTheme,
      currency: "UGX",
      order_sms: next?.order_sms ?? orderSms,
      marketing_emails: next?.marketing_emails ?? marketingEmails,
      updated_at: new Date().toISOString(),
    };
    setSaving(true);
    try {
      const { error } = await supabase
        .from("user_preferences" as never)
        .upsert(payload as never, { onConflict: "user_id" } as never);
      if (error) throw error;
      toast.success("Preferences saved");
      void qc.invalidateQueries({ queryKey: ["user-preferences", user.id] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't save preferences");
    } finally {
      setSaving(false);
    }
  };

  const sendPasswordReset = async () => {
    if (!user?.email || resetSending) return;
    setResetSending(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(user.email, {
        redirectTo: `${window.location.origin}/reset-password`,
      });
      if (error) throw error;
      toast.success(`Password reset link sent to ${user.email}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not send reset link");
    } finally {
      setResetSending(false);
    }
  };

  const resendVerification = async () => {
    if (!user?.email) return;
    const { error } = await supabase.auth.resend({
      type: "signup",
      email: user.email,
      options: { emailRedirectTo: `${window.location.origin}/auth` },
    });
    if (error) toast.error(error.message);
    else toast.success(`Verification email sent to ${user.email}`);
  };

  const isEmailVerified = Boolean(user?.email_confirmed_at || user?.confirmed_at);

  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <section className={panel}>
        <h2 className="text-lg font-extrabold">App & appearance</h2>
        <p className="mt-1 text-sm text-muted-foreground">Choose your theme, currency and notification preferences.</p>

        <div className="mt-4 grid gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm font-bold">Theme</p>
              <p className="text-xs text-muted-foreground">Matches your preference across web and mobile.</p>
            </div>
            <ThemeSegmented />
          </div>

          <div className="flex items-center justify-between gap-3 rounded-2xl border bg-secondary/40 px-4 py-3">
            <div>
              <p className="text-sm font-bold">Store currency</p>
              <p className="text-xs text-muted-foreground">Uganda Shillings (prices include delivery breakdown)</p>
            </div>
            <span className="rounded-full bg-card px-3 py-1 text-xs font-extrabold">UGX</span>
          </div>

          <label className="flex min-h-11 cursor-pointer items-center justify-between gap-3 rounded-2xl border px-4 py-3">
            <div>
              <p className="text-sm font-bold">Order SMS & delivery updates</p>
              <p className="text-xs text-muted-foreground">Alerts when your order is confirmed, picked up or arriving.</p>
            </div>
            <input
              type="checkbox"
              checked={orderSms}
              onChange={(e) => setOrderSms(e.target.checked)}
              className="h-5 w-5 accent-brand-red"
            />
          </label>

          <label className="flex min-h-11 cursor-pointer items-center justify-between gap-3 rounded-2xl border px-4 py-3">
            <div>
              <p className="text-sm font-bold">Deals & restock emails</p>
              <p className="text-xs text-muted-foreground">Occasional Kampala flash offers and back-in-stock alerts.</p>
            </div>
            <input
              type="checkbox"
              checked={marketingEmails}
              onChange={(e) => setMarketingEmails(e.target.checked)}
              className="h-5 w-5 accent-brand-red"
            />
          </label>

          {prefsQuery.data?.tableAvailable !== false ? (
            <button
              type="button"
              disabled={saving}
              onClick={() => void savePreferences()}
              className={`${btnPrimary} tap-press min-h-11 justify-self-start`}
            >
              {saving ? "Saving…" : "Save preferences"}
            </button>
          ) : (
            <p className="text-xs text-muted-foreground">
              Theme preference is saved automatically on this device. Notification sync activates once your Supabase database migration is applied.
            </p>
          )}
        </div>
      </section>

      <div className="grid h-fit gap-5">
        <section className={panel}>
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-lg font-extrabold">Glavebox mobile app</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                {isStandalone
                  ? "Running in standalone mobile app mode for faster browsing and order tracking."
                  : isInstalled
                    ? "Installed on your device. Open from your home screen for the full app experience."
                    : "Install Glavebox on your home screen for instant launch and quick order tracking."}
              </p>
            </div>
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-brand-red/10 text-brand-red">
              <Smartphone className="h-5 w-5" />
            </span>
          </div>
          {!isStandalone && (
            <button
              type="button"
              onClick={openInstallDialog}
              className={`${btnGhost} tap-press mt-4 min-h-11`}
            >
              <Download className="h-4 w-4" />
              {isInstalled ? "App install guide" : "Install Glavebox app"}
            </button>
          )}
        </section>

        <section className={panel}>
          <h2 className="text-lg font-extrabold">Security & verification</h2>
          <div className="mt-3 grid gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border px-4 py-3 text-sm">
              <div>
                <p className="font-bold">Email verification</p>
                <p className="text-xs text-muted-foreground">{user?.email}</p>
              </div>
              {isEmailVerified ? (
                <span className="rounded-full bg-success/10 px-2.5 py-1 text-xs font-bold text-success">Verified</span>
              ) : (
                <button type="button" onClick={resendVerification} className="min-h-11 text-xs font-bold text-brand-blue underline">
                  Resend verification
                </button>
              )}
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={resetSending}
                onClick={sendPasswordReset}
                className={`${btnGhost} tap-press min-h-11`}
              >
                <KeyRound className="h-4 w-4" />
                {resetSending ? "Sending reset email…" : "Email password reset link"}
              </button>
              <Link to="." search={{ tab: "profile" }} className={`${btnGhost} tap-press min-h-11`}>
                Change password
              </Link>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
