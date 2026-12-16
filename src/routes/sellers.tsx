import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Crown, TrendingUp, Users, Wallet } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { btnPrimary, inputCls, panel } from "@/components/site/Empty";

export const Route = createFileRoute("/sellers")({
  head: () => ({
    meta: [
      { title: "Sell on Glavebox — Grow your business" },
      { name: "description", content: "Apply to sell on Glavebox and reach customers across Greater Kampala." },
      { property: "og:title", content: "Sell on Glavebox" },
      { property: "og:description", content: "Apply to sell on Glavebox and reach customers across Greater Kampala." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Sellers,
});

function Sellers() {
  const { user, isSeller } = useAuth();
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const app = useQuery({
    queryKey: ["my-seller-app", user?.id],
    enabled: !!user,
    queryFn: async () => (await supabase.from("seller_applications").select("*").eq("user_id", user!.id).order("created_at", { ascending: false }).limit(1).maybeSingle()).data,
  });
  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    setBusy(true);
    const { error } = await supabase.from("seller_applications").insert({
      user_id: user!.id, business_name: (f["business_name"] ?? "").slice(0, 120), contact_name: (f["contact_name"] ?? "").slice(0, 120),
      phone: (f["phone"] ?? "").slice(0, 20), email: user!.email ?? "", location: (f["location"] ?? "").slice(0, 120),
      categories: (f["categories"] ?? "").slice(0, 300), description: (f["description"] ?? "").slice(0, 2000),
    });
    setBusy(false);
    if (error) return void toast.error(error.message);
    await supabase.from("admin_notifications" as never).insert({
      category: "suppliers",
      title: `New supplier application: ${(f["business_name"] ?? "").slice(0, 80)}`,
      body: `Submitted by ${(f["contact_name"] ?? "").slice(0, 80)} (${(f["location"] ?? "").slice(0, 80)}).`,
      severity: "info",
    } as never).then(() => {}, () => {});
    toast.success("Application sent — we'll review it shortly");
    qc.invalidateQueries({ queryKey: ["my-seller-app"] });
  };
  return (
    <div>
      <section className="hero-glow relative overflow-hidden rounded-3xl p-8 text-white sm:p-12">
        <Crown aria-hidden className="animate-float absolute right-10 top-10 hidden h-32 w-32 text-white/15 sm:block" />
        <span className="text-[11px] font-bold tracking-widest text-white/70">GLAVEBOX PARTNER NETWORK</span>
        <h1 className="mt-2 max-w-xl text-4xl font-extrabold tracking-tight">Grow your business with Glavebox.</h1>
        <p className="mt-3 max-w-lg text-sm text-white/75">Reach more customers across Kampala. Apply once, list your products, and we'll review each listing before it goes live.</p>
        <a href="#apply" className={`${btnPrimary} mt-6`}>Apply to become a seller →</a>
      </section>
      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        {[{ i: Users, t: "More customers", s: "Your products in front of shoppers across Greater Kampala." }, { i: TrendingUp, t: "Simple dashboard", s: "Manage listings and see your orders in one place." }, { i: Wallet, t: "Clear earnings", s: "Track sales for every item you sell." }].map(({ i: I, t, s }) => (
          <div key={t} className={`${panel} reveal is-visible`}><I className="h-6 w-6 text-brand-blue" /><b className="mt-3 block">{t}</b><p className="text-sm text-muted-foreground">{s}</p></div>
        ))}
      </div>
      <section id="apply" className={`${panel} mt-6 scroll-mt-40`}>
        <h2 className="text-xl font-extrabold">Seller application</h2>
        {!user ? (
          <div className="mt-3"><p className="text-sm text-muted-foreground">Sign in or create an account to apply.</p><Link to="/auth" className={`${btnPrimary} mt-4`}>Sign in to apply</Link></div>
        ) : isSeller ? (
          <div className="mt-3"><p className="text-sm">You're an approved Glavebox seller.</p><Link to="/seller" className={`${btnPrimary} mt-4`}>Open seller dashboard</Link></div>
        ) : app.data && app.data.status !== "rejected" ? (
          <p className="mt-3 rounded-xl bg-warning/15 p-4 text-sm">Your application for <b>{app.data.business_name}</b> is being reviewed. We'll be in touch.</p>
        ) : (
          <form onSubmit={submit} className="mt-4 grid gap-3 sm:grid-cols-2">
            {app.data?.status === "rejected" && <p className="rounded-xl bg-destructive/10 p-3 text-sm text-destructive sm:col-span-2">Your previous application wasn't approved{app.data.review_note ? `: ${app.data.review_note}` : "."} You can apply again.</p>}
            <label className="grid gap-1 text-sm font-semibold">Business name<input name="business_name" required className={inputCls} /></label>
            <label className="grid gap-1 text-sm font-semibold">Contact person<input name="contact_name" required className={inputCls} /></label>
            <label className="grid gap-1 text-sm font-semibold">Phone<input name="phone" required pattern="\+?[0-9 ]{9,16}" className={inputCls} /></label>
            <label className="grid gap-1 text-sm font-semibold">Location<input name="location" required placeholder="e.g. Kampala Central" className={inputCls} /></label>
            <label className="grid gap-1 text-sm font-semibold sm:col-span-2">What do you sell?<input name="categories" required placeholder="e.g. Electronics, phone accessories" className={inputCls} /></label>
            <label className="grid gap-1 text-sm font-semibold sm:col-span-2">Tell us about your business<textarea name="description" rows={4} className={inputCls} /></label>
            <button disabled={busy} className={`${btnPrimary} justify-self-start`}>Submit application</button>
          </form>
        )}
      </section>
    </div>
  );
}
