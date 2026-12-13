import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { z } from "zod";
import { LogOut, MapPin, Package, Trash2, User as UserIcon, ShieldCheck } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { zonesQuery } from "@/lib/catalog";
import { formatUGX } from "@/lib/format";
import { StatusBadge } from "@/components/site/OrderTimeline";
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
] as const;

function Account() {
  const { tab = "orders" } = Route.useSearch();
  const { user, isStaff } = useAuth();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const adminExists = useQuery({ queryKey: ["admin-exists"], queryFn: async () => (await supabase.rpc("admin_exists")).data ?? true });

  const signOut = async () => {
    await qc.cancelQueries();
    qc.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  };
  const claim = async () => {
    const { data } = await supabase.rpc("claim_first_admin");
    if (data) { toast.success("You're now the Glavebox administrator"); qc.invalidateQueries(); navigate({ to: "/admin" }); }
    else toast.error("An administrator already exists");
  };

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div><h1 className="text-3xl font-extrabold tracking-tight">My account</h1><p className="text-sm text-muted-foreground">{user?.email}</p></div>
        <button onClick={signOut} className={btnGhost}><LogOut className="h-4 w-4" />Sign out</button>
      </div>
      {adminExists.data === false && !isStaff && (
        <div className={`${panel} mb-5 flex flex-wrap items-center justify-between gap-3 border-brand-blue/40`}>
          <div className="flex items-center gap-3"><ShieldCheck className="h-6 w-6 text-brand-blue" /><div><b>Set up your store</b><p className="text-xs text-muted-foreground">No administrator exists yet. The first person to claim this becomes the owner.</p></div></div>
          <button onClick={claim} className={btnPrimary}>Become administrator</button>
        </div>
      )}
      <div className="mb-5 flex gap-2 overflow-x-auto">
        {TABS.map(({ id, label, icon: I }) => (
          <Link key={id} to="." search={{ tab: id }} className={`flex shrink-0 items-center gap-2 rounded-full px-4 py-2 text-sm font-bold transition ${tab === id ? "bg-navy text-white" : "border bg-card hover:bg-secondary"}`}><I className="h-4 w-4" />{label}</Link>
        ))}
      </div>
      {tab === "orders" && <Orders />}
      {tab === "addresses" && <Addresses />}
      {tab === "profile" && <Profile />}
    </div>
  );
}

function Orders() {
  const { user } = useAuth();
  const q = useQuery({
    queryKey: ["orders", "mine", user?.id],
    queryFn: async () => (await supabase.from("orders").select("id,order_number,status,total,created_at,order_items(count)").eq("user_id", user!.id).order("created_at", { ascending: false })).data ?? [],
  });
  if (q.isLoading) return <div className="h-40 animate-pulse rounded-2xl bg-muted" />;
  if (!q.data?.length) return <Empty icon={<Package className="h-7 w-7" />} title="No orders yet" action={<Link to="/shop" className={btnPrimary}>Start shopping</Link>}>When you place an order it will appear here with live updates.</Empty>;
  return (
    <div className={`${panel} divide-y p-0 sm:p-0`}>
      {q.data.map((o) => (
        <Link key={o.id} to="/orders/$number" params={{ number: o.order_number }} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 p-4 transition hover:bg-secondary/60">
          <div className="min-w-0"><b>{o.order_number}</b><p className="text-xs text-muted-foreground">{new Date(o.created_at).toLocaleDateString("en-GB", { dateStyle: "medium" })} · {formatUGX(o.total)}</p></div>
          <StatusBadge status={o.status} />
        </Link>
      ))}
    </div>
  );
}

function Addresses() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const zones = useQuery(zonesQuery());
  const q = useQuery({ queryKey: ["addresses", user?.id], queryFn: async () => (await supabase.from("addresses").select("*").order("created_at", { ascending: false })).data ?? [] });
  const [adding, setAdding] = useState(false);
  const save = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    const { error } = await supabase.from("addresses").insert({
      user_id: user!.id, label: f["label"] || "Home", recipient: f["recipient"] ?? "", phone: f["phone"] ?? "",
      zone_id: f["zone_id"] || null, area: f["area"] ?? "", details: f["details"] ?? "", is_default: !q.data?.length,
    });
    if (error) return void toast.error(error.message);
    toast.success("Address saved"); setAdding(false); qc.invalidateQueries({ queryKey: ["addresses"] });
  };
  const remove = async (id: string) => { await supabase.from("addresses").delete().eq("id", id); qc.invalidateQueries({ queryKey: ["addresses"] }); toast("Address removed"); };
  const makeDefault = async (id: string) => {
    await supabase.from("addresses").update({ is_default: false }).eq("user_id", user!.id);
    await supabase.from("addresses").update({ is_default: true }).eq("id", id);
    qc.invalidateQueries({ queryKey: ["addresses"] });
  };
  return (
    <div className="grid gap-4">
      <div className="grid gap-3 sm:grid-cols-2">
        {q.data?.map((a) => (
          <div key={a.id} className={panel}>
            <div className="flex items-start justify-between gap-2"><b>{a.label}{a.is_default && <span className="ml-2 rounded-full bg-success/10 px-2 py-0.5 text-[10px] text-success">Default</span>}</b>
              <button aria-label="Delete address" onClick={() => remove(a.id)} className="text-muted-foreground hover:text-destructive"><Trash2 className="h-4 w-4" /></button></div>
            <p className="mt-2 text-sm">{a.recipient} · {a.phone}</p>
            <p className="text-sm text-muted-foreground">{a.area}{a.details ? ` — ${a.details}` : ""}</p>
            <p className="text-xs text-muted-foreground">{zones.data?.find((z) => z.id === a.zone_id)?.name}</p>
            {!a.is_default && <button onClick={() => makeDefault(a.id)} className="mt-2 text-xs font-bold text-brand-blue">Make default</button>}
          </div>
        ))}
      </div>
      {adding ? (
        <form onSubmit={save} className={`${panel} grid gap-3 sm:grid-cols-2`}>
          <input name="label" placeholder="Label (Home, Work…)" className={inputCls} />
          <input name="recipient" required placeholder="Recipient name" className={inputCls} />
          <input name="phone" required pattern="\+?[0-9 ]{9,16}" placeholder="Phone number" className={inputCls} />
          <select name="zone_id" className={inputCls} aria-label="Delivery area"><option value="">Delivery area</option>{zones.data?.filter((z) => z.active).map((z) => <option key={z.id} value={z.id}>{z.name}</option>)}</select>
          <input name="area" required placeholder="Neighbourhood / street" className={inputCls} />
          <input name="details" placeholder="Directions & landmarks" className={inputCls} />
          <div className="flex gap-2 sm:col-span-2"><button className={btnPrimary}>Save address</button><button type="button" onClick={() => setAdding(false)} className={btnGhost}>Cancel</button></div>
        </form>
      ) : <button onClick={() => setAdding(true)} className={`${btnGhost} justify-self-start`}>+ Add address</button>}
    </div>
  );
}

function Profile() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const p = useQuery({ queryKey: ["profile", user?.id], queryFn: async () => (await supabase.from("profiles").select("*").eq("id", user!.id).maybeSingle()).data });
  const [busy, setBusy] = useState(false);
  if (p.isLoading) return <div className="h-40 animate-pulse rounded-2xl bg-muted" />;
  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <form className={`${panel} grid gap-3`} onSubmit={async (e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        setBusy(true);
        const { error } = await supabase.from("profiles").update({ full_name: String(f.get("full_name") ?? "").slice(0, 120), phone: String(f.get("phone") ?? "").slice(0, 20), updated_at: new Date().toISOString() }).eq("id", user!.id);
        setBusy(false);
        if (error) return void toast.error(error.message);
        toast.success("Profile updated"); qc.invalidateQueries({ queryKey: ["profile"] });
      }}>
        <h2 className="text-lg font-extrabold">Your details</h2>
        <label className="grid gap-1 text-sm font-semibold">Full name<input name="full_name" defaultValue={p.data?.full_name} className={inputCls} /></label>
        <label className="grid gap-1 text-sm font-semibold">Phone<input name="phone" defaultValue={p.data?.phone} pattern="\+?[0-9 ]{9,16}" className={inputCls} /></label>
        <button disabled={busy} className={`${btnPrimary} justify-self-start`}>Save changes</button>
      </form>
      <form className={`${panel} grid gap-3`} onSubmit={async (e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        const { error } = await supabase.auth.updateUser({ password: String(f.get("password")), current_password: String(f.get("current")) } as { password: string });
        if (error) return void toast.error(error.message);
        toast.success("Password changed"); e.currentTarget.reset();
      }}>
        <h2 className="text-lg font-extrabold">Change password</h2>
        <input name="current" type="password" required placeholder="Current password" aria-label="Current password" className={inputCls} />
        <input name="password" type="password" required minLength={8} placeholder="New password" aria-label="New password" className={inputCls} />
        <button className={`${btnGhost} justify-self-start`}>Update password</button>
      </form>
    </div>
  );
}
