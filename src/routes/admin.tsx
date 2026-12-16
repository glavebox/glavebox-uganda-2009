import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { AdminAuthGate } from "@/components/admin/AdminAuthGate";
import { AdminShell, type AdminSectionId } from "@/components/admin/AdminShell";
import { AdminOverview } from "@/components/admin/AdminOverview";
import {
  CategoriesPanel,
  CustomersPanel,
  InventoryPanel,
  OrdersPanel,
  ProductsPanel,
} from "@/components/admin/AdminCommercePanels";
import {
  DeliveryPartnersPanel,
  PaymentsPanel,
  SupplierApplicationsPanel,
  SuppliersPanel,
  TransactionsPanel,
  ZonesAndDeliveriesPanel,
} from "@/components/admin/AdminSupplyFinancePanels";
import {
  ActivityLogsPanel,
  AppSettingsPanel,
  DiscountsAndPromotionsPanel,
  EmailManagementPanel,
  MarketingBannersPanel,
  NotificationsPanel,
  ReportsPanel,
  ReviewsPanel,
  SupportPanel,
  SystemHealthPanel,
  TeamAndRolesPanel,
  WebsiteSettingsPanel,
} from "@/components/admin/AdminGrowthSystemPanels";

export const Route = createFileRoute("/admin")({
  ssr: false,
  validateSearch: z.object({ tab: z.string().optional() }),
  head: () => ({
    meta: [
      { title: "Operations Portal — Glavebox" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
  component: AdminPortal,
});

function AdminPortal() {
  const { tab = "overview" } = Route.useSearch();
  const requested = tab as AdminSectionId;

  return (
    <AdminAuthGate>
      <AdminShell activeTab={requested}>
        {(allowedSections) => {
          const active = allowedSections.find((s) => s.id === requested)?.id ?? allowedSections[0]?.id ?? "overview";
          switch (active) {
            case "overview":
              return <AdminOverview />;
            case "orders":
              return <OrdersPanel />;
            case "products":
              return <ProductsPanel />;
            case "categories":
              return <CategoriesPanel />;
            case "inventory":
              return <InventoryPanel />;
            case "customers":
              return <CustomersPanel />;
            case "suppliers":
              return <SuppliersPanel />;
            case "supplier-apps":
              return <SupplierApplicationsPanel />;
            case "payments":
              return <PaymentsPanel />;
            case "transactions":
              return <TransactionsPanel />;
            case "deliveries":
              return <ZonesAndDeliveriesPanel />;
            case "delivery-partners":
              return <DeliveryPartnersPanel />;
            case "discounts":
              return <DiscountsAndPromotionsPanel />;
            case "marketing":
              return <MarketingBannersPanel />;
            case "reviews":
              return <ReviewsPanel />;
            case "support":
              return <SupportPanel />;
            case "notifications":
              return <NotificationsPanel />;
            case "emails":
              return <EmailManagementPanel />;
            case "reports":
              return <ReportsPanel />;
            case "team":
              return <TeamAndRolesPanel />;
            case "activity":
              return <ActivityLogsPanel />;
            case "website-settings":
              return <WebsiteSettingsPanel />;
            case "app-settings":
              return <AppSettingsPanel />;
            case "system-health":
              return <SystemHealthPanel />;
            default:
              return <AdminOverview />;
          }
        }}
      </AdminShell>
    </AdminAuthGate>
  );
}
