import { useState, type ReactNode } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import {
  Activity,
  Award,
  BarChart3,
  Bell,
  Boxes,
  Building2,
  CreditCard,
  ExternalLink,
  FolderTree,
  Globe,
  Headphones,
  LayoutDashboard,
  LogOut,
  Mail,
  MapPin,
  Megaphone,
  Menu,
  Package,
  Percent,
  Receipt,
  Server,
  Shield,
  ShoppingBag,
  Smartphone,
  Star,
  Truck,
  UserCheck,
  Users,
  X,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth, type Role } from "@/hooks/use-auth";
import { Brand } from "@/components/site/Brand";
import { ThemeToggle } from "@/components/site/ThemeToggle";

export type AdminSectionId =
  | "overview"
  | "orders"
  | "products"
  | "categories"
  | "inventory"
  | "customers"
  | "suppliers"
  | "supplier-apps"
  | "payments"
  | "transactions"
  | "deliveries"
  | "delivery-partners"
  | "discounts"
  | "marketing"
  | "reviews"
  | "support"
  | "notifications"
  | "emails"
  | "reports"
  | "team"
  | "activity"
  | "website-settings"
  | "app-settings"
  | "system-health";

export interface AdminNavItem {
  id: AdminSectionId;
  label: string;
  group: string;
  icon: typeof LayoutDashboard;
  roles: Role[];
}

const ALL_ADMIN: Role[] = ["super_admin", "admin"];
const ALL_STAFF: Role[] = [
  "super_admin",
  "admin",
  "order_manager",
  "product_manager",
  "supplier_manager",
  "finance_manager",
  "support_manager",
  "delivery_manager",
  "manager",
  "staff",
];

export const ADMIN_SECTIONS: AdminNavItem[] = [
  { id: "overview", label: "Overview", group: "Operations", icon: LayoutDashboard, roles: ALL_STAFF },
  { id: "orders", label: "Orders", group: "Operations", icon: ShoppingBag, roles: [...ALL_ADMIN, "manager", "staff", "order_manager"] },
  { id: "products", label: "Products", group: "Catalog & Supply", icon: Package, roles: [...ALL_ADMIN, "manager", "product_manager"] },
  { id: "categories", label: "Categories", group: "Catalog & Supply", icon: FolderTree, roles: [...ALL_ADMIN, "manager", "product_manager"] },
  { id: "inventory", label: "Inventory", group: "Catalog & Supply", icon: Boxes, roles: [...ALL_ADMIN, "manager", "product_manager"] },
  { id: "suppliers", label: "Suppliers", group: "Catalog & Supply", icon: Building2, roles: [...ALL_ADMIN, "manager", "supplier_manager"] },
  { id: "supplier-apps", label: "Supplier applications", group: "Catalog & Supply", icon: UserCheck, roles: [...ALL_ADMIN, "manager", "supplier_manager", "staff"] },
  { id: "customers", label: "Customers", group: "Customers & Support", icon: Users, roles: [...ALL_ADMIN, "manager", "support_manager", "staff"] },
  { id: "reviews", label: "Reviews & ratings", group: "Customers & Support", icon: Star, roles: [...ALL_ADMIN, "manager", "support_manager"] },
  { id: "support", label: "Customer support", group: "Customers & Support", icon: Headphones, roles: [...ALL_ADMIN, "manager", "support_manager", "staff"] },
  { id: "payments", label: "Payments", group: "Finance & Logistics", icon: CreditCard, roles: [...ALL_ADMIN, "manager", "finance_manager"] },
  { id: "transactions", label: "Transactions", group: "Finance & Logistics", icon: Receipt, roles: [...ALL_ADMIN, "manager", "finance_manager"] },
  { id: "deliveries", label: "Deliveries & zones", group: "Finance & Logistics", icon: MapPin, roles: [...ALL_ADMIN, "manager", "delivery_manager", "order_manager"] },
  { id: "delivery-partners", label: "Delivery partners", group: "Finance & Logistics", icon: Truck, roles: [...ALL_ADMIN, "manager", "delivery_manager"] },
  { id: "discounts", label: "Discounts & promos", group: "Growth & Comms", icon: Percent, roles: [...ALL_ADMIN, "manager"] },
  { id: "marketing", label: "Marketing & banners", group: "Growth & Comms", icon: Megaphone, roles: [...ALL_ADMIN, "manager"] },
  { id: "notifications", label: "Notifications", group: "Growth & Comms", icon: Bell, roles: ALL_STAFF },
  { id: "emails", label: "Email management", group: "Growth & Comms", icon: Mail, roles: [...ALL_ADMIN, "manager"] },
  { id: "reports", label: "Reports & analytics", group: "Governance & System", icon: BarChart3, roles: [...ALL_ADMIN, "manager", "finance_manager"] },
  { id: "team", label: "Admin users & roles", group: "Governance & System", icon: Shield, roles: ALL_ADMIN },
  { id: "activity", label: "Activity logs", group: "Governance & System", icon: Activity, roles: [...ALL_ADMIN, "manager"] },
  { id: "website-settings", label: "Website settings", group: "Governance & System", icon: Globe, roles: ALL_ADMIN },
  { id: "app-settings", label: "App settings", group: "Governance & System", icon: Smartphone, roles: ALL_ADMIN },
  { id: "system-health", label: "DB & system health", group: "Governance & System", icon: Server, roles: ALL_ADMIN },
];

export function AdminShell({
  activeTab,
  children,
}: {
  activeTab: AdminSectionId;
  children: (allowedSections: AdminNavItem[]) => ReactNode;
}) {
  const { user, roles } = useAuth();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [drawerOpen, setDrawerOpen] = useState(false);

  const allowed = ADMIN_SECTIONS.filter((s) => roles.some((r) => s.roles.includes(r)));
  const groups = Array.from(new Set(allowed.map((s) => s.group)));

  const signOut = async () => {
    await qc.cancelQueries();
    qc.clear();
    await supabase.auth.signOut();
    navigate({ to: "/admin", replace: true });
  };

  const navBody = (
    <div className="flex h-full flex-col gap-4 p-3">
      <div className="flex items-center justify-between px-2 py-1">
        <div>
          <Brand />
          <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-brand-red/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-brand-red">
            <Award className="h-3 w-3" /> Operations Portal
          </span>
        </div>
        <button aria-label="Close sidebar" onClick={() => setDrawerOpen(false)} className="rounded-lg p-1.5 hover:bg-secondary lg:hidden">
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="flex-1 space-y-5 overflow-y-auto px-1">
        {groups.map((g) => (
          <div key={g}>
            <div className="mb-1.5 px-2.5 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">{g}</div>
            <div className="space-y-0.5">
              {allowed
                .filter((s) => s.group === g)
                .map((s) => {
                  const Icon = s.icon;
                  const active = activeTab === s.id;
                  return (
                    <Link
                      key={s.id}
                      to="/admin"
                      search={{ tab: s.id }}
                      onClick={() => setDrawerOpen(false)}
                      className={`flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-xs font-bold transition ${
                        active ? "bg-navy text-white shadow-xs" : "text-foreground/80 hover:bg-secondary hover:text-foreground"
                      }`}
                    >
                      <Icon className={`h-4 w-4 shrink-0 ${active ? "text-brand-red" : "text-muted-foreground"}`} />
                      <span className="truncate">{s.label}</span>
                    </Link>
                  );
                })}
            </div>
          </div>
        ))}
      </div>

      <div className="border-t pt-3">
        <div className="mb-2 px-2">
          <div className="truncate text-xs font-bold">{user?.email}</div>
          <div className="truncate text-[11px] text-muted-foreground">{roles.join(", ")}</div>
        </div>
        <div className="grid gap-1">
          <Link to="/" className="flex items-center gap-2 rounded-xl px-2.5 py-2 text-xs font-semibold text-muted-foreground hover:bg-secondary hover:text-foreground">
            <ExternalLink className="h-3.5 w-3.5" /> Open public storefront
          </Link>
          <button
            onClick={signOut}
            className="flex items-center gap-2 rounded-xl px-2.5 py-2 text-left text-xs font-semibold text-destructive hover:bg-destructive/10"
          >
            <LogOut className="h-3.5 w-3.5" /> Sign out
          </button>
        </div>
      </div>
    </div>
  );

  const currentMeta = ADMIN_SECTIONS.find((s) => s.id === activeTab);

  return (
    <div className="flex min-h-screen bg-background">
      <aside className="hidden w-64 shrink-0 border-r bg-card lg:block">
        <div className="sticky top-0 h-screen">{navBody}</div>
      </aside>

      {drawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Admin navigation">
          <button aria-label="Close" onClick={() => setDrawerOpen(false)} className="absolute inset-0 bg-ink/60" />
          <div className="relative h-full w-72 bg-card shadow-xl">{navBody}</div>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b bg-card/95 px-4 backdrop-blur sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <button aria-label="Open admin menu" onClick={() => setDrawerOpen(true)} className="rounded-xl border p-2 hover:bg-secondary lg:hidden">
              <Menu className="h-4 w-4" />
            </button>
            <div className="min-w-0">
              <h1 className="truncate text-base font-extrabold tracking-tight sm:text-lg">{currentMeta?.label ?? "Overview"}</h1>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <ThemeToggle />
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1440px] flex-1 p-4 sm:p-6">{children(allowed)}</main>
      </div>
    </div>
  );
}
