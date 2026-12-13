import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { Overview, OrdersPanel, ProductsPanel, CategoriesPanel, ZonesPanel, DiscountsPanel, SellersPanel, MessagesPanel, StaffPanel } from "@/components/admin/Panels";

export const Route = createFileRoute("/_authenticated/admin")({
  validateSearch: z.object({ tab: z.string().optional() }),
  beforeLoad: async () => {
    const { data: u } = await supabase.auth.getUser();
    const { data } = await supabase.from("user_roles").select("role").eq("user_id", u.user?.id ?? "");
    if (!data?.some((r) => ["admin", "manager", "staff"].includes(r.role))) throw redirect({ to: "/account" });
  },
  head: () => ({ meta: [{ title: "Admin — Glavebox" }, { name: "robots", content: "noindex" }] }),
  component: Admin,
});

const TABS = [
  { id: "overview", label: "Overview", level: "staff" },
  { id: "orders", label: "Orders", level: "staff" },
  { id: "products", label: "Products", level: "manager" },
  { id: "categories", label: "Categories", level: "manager" },
  { id: "delivery", label: "Delivery", level: "manager" },
  { id: "discounts", label: "Discounts", level: "manager" },
  { id: "sellers", label: "Sellers", level: "staff" },
  { id: "messages", label: "Messages", level: "staff" },
  { id: "team", label: "Team", level: "admin" },
] as const;

function Admin() {
  const { tab = "overview" } = Route.useSearch();
  const { isAdmin, isManager } = useAuth();
  const allowed = TABS.filter((t) => t.level === "staff" || (t.level === "manager" && isManager) || (t.level === "admin" && isAdmin));
  const current = allowed.find((t) => t.id === tab)?.id ?? "overview";
  return (
    <div>
      <h1 className="mb-1 text-3xl font-extrabold tracking-tight">Glavebox admin</h1>
      <p className="mb-5 text-sm text-muted-foreground">Review orders, confirm supplier availability and run the store.</p>
      <div className="mb-5 flex gap-2 overflow-x-auto pb-1">
        {allowed.map((t) => <Link key={t.id} to="." search={{ tab: t.id }} className={`shrink-0 rounded-full px-4 py-2 text-sm font-bold transition ${current === t.id ? "bg-navy text-white" : "border bg-card hover:bg-secondary"}`}>{t.label}</Link>)}
      </div>
      {current === "overview" && <Overview />}
      {current === "orders" && <OrdersPanel />}
      {current === "products" && <ProductsPanel />}
      {current === "categories" && <CategoriesPanel />}
      {current === "delivery" && <ZonesPanel />}
      {current === "discounts" && <DiscountsPanel />}
      {current === "sellers" && <SellersPanel />}
      {current === "messages" && <MessagesPanel />}
      {current === "team" && <StaffPanel />}
    </div>
  );
}
