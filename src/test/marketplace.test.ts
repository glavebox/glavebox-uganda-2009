import { QueryClient } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { routeTree } from "@/routeTree.gen";
import { createMockSupabaseClient, decodeMockBearerToken } from "@/integrations/supabase/mock";
import { getEmailConfigStatus, renderGlaveboxEmail, sendGlaveboxEmail } from "@/lib/email.server";
import { PwaProvider, usePwa } from "@/hooks/use-pwa";

describe("Marketplace routing & isolation", () => {
  it("routes /admin outside the public _authenticated layout", () => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });
    const matches = router.matchRoutes("/admin");
    expect(matches.some((m) => m.routeId === "/admin")).toBe(true);
    expect(matches.some((m) => m.routeId === "/_authenticated")).toBe(false);
  });
});

describe("PWA standalone vs true website shell", () => {
  it("defaults to true website mode (not standalone) on standard browser SSR", () => {
    function Probe() {
      const { isStandalone } = usePwa();
      return createElement("div", { "data-standalone": String(isStandalone) });
    }
    const html = renderToStaticMarkup(
      createElement(PwaProvider, null, createElement(Probe)),
    );
    expect(html).toContain('data-standalone="false"');
  });
});

describe("Email service configuration & rendering", () => {
  it("reports not configured honestly when SMTP and Resend secrets are absent", async () => {
    const status = getEmailConfigStatus();
    expect(status.configured).toBe(false);
    expect(status.missingVars.length).toBeGreaterThan(0);

    const rendered = renderGlaveboxEmail("order_confirmed", {
      orderNumber: "GB-2026-1001",
      customerName: "Namono Sarah",
      total: "UGX 125,000",
    });
    expect(rendered.subject).toContain("GB-2026-1001");
    expect(rendered.html).toContain("Glave");
    expect(rendered.html).toContain("UGX 125,000");

    const res = await sendGlaveboxEmail({
      templateKey: "order_confirmed",
      to: "sarah@example.com",
      data: { orderNumber: "GB-2026-1001", total: "UGX 125,000" },
    });
    expect(res.ok).toBe(false);
    expect(res.status).toBe("not_configured");
  });
});

describe("Transactional marketplace & RBAC flows (mock DB fallback)", () => {
  it("handles auth tokens, admin bootstrap, idempotent checkout, and order cancellation", async () => {
    const client = createMockSupabaseClient();

    const { data: signedUp, error: signErr } = await client.auth.signUp({
      email: "buyer@glavebox.test",
      password: "Password123!",
      options: { data: { full_name: "Kato Brian", phone: "+256700123456" } },
    });
    expect(signErr).toBeNull();
    expect(signedUp.session?.access_token).toBeTruthy();

    const decoded = decodeMockBearerToken(signedUp.session!.access_token);
    expect(decoded?.email).toBe("buyer@glavebox.test");

    const { data: adminBefore } = await client.rpc("admin_exists");
    expect(adminBefore).toBe(false);
    const { data: claimed } = await client.rpc("claim_first_admin");
    expect(claimed).toBe(true);
    const { data: claimedAgain } = await client.rpc("claim_first_admin");
    expect(claimedAgain).toBe(false);

    const { data: zones } = await client.from("delivery_zones").select("*");
    expect((zones ?? []).length).toBeGreaterThan(0);
    const zoneId = zones![0]!.id;

    const { data: cats } = await client.from("categories").select("*");
    const catId = cats![0]!.id;

    const prodId = "test-prod-1";
    await client.from("products").insert({
      id: prodId,
      name: "Kampala Coffee Roasters Pack",
      slug: "kampala-coffee-pack",
      price: 45000,
      category_id: catId,
      status: "published",
      availability: "available",
    });

    await client.from("cart_items").insert({
      user_id: signedUp.user!.id,
      product_id: prodId,
      quantity: 2,
    });

    const key = "checkout-idem-key-123";
    const firstOrder = await client.rpc("place_order", {
      _zone_id: zoneId,
      _recipient: "Kato Brian",
      _phone: "+256700123456",
      _area: "Kololo",
      _details: "Acacia Ave",
      _notes: "",
      _code: "",
      _payment_method: "mobile_money",
      _checkout_key: key,
    } as never);
    expect(firstOrder.error).toBeNull();
    expect(firstOrder.data).toMatch(/^GB-/);

    const secondOrder = await client.rpc("place_order", {
      _zone_id: zoneId,
      _recipient: "Kato Brian",
      _phone: "+256700123456",
      _area: "Kololo",
      _details: "Acacia Ave",
      _notes: "",
      _code: "",
      _payment_method: "mobile_money",
      _checkout_key: key,
    } as never);
    expect(secondOrder.data).toBe(firstOrder.data);

    const { data: orderRow } = await client
      .from("orders")
      .select("id,status,total")
      .eq("order_number", firstOrder.data!)
      .single();
    expect(orderRow?.status).toBe("pending_review");
    expect(orderRow?.total).toBe(90000 + zones![0]!.fee);

    const cancelRes = await client.rpc("cancel_own_order", { _order_id: orderRow!.id });
    expect(cancelRes.error).toBeNull();

    const { data: cancelledOrder } = await client
      .from("orders")
      .select("status")
      .eq("id", orderRow!.id)
      .single();
    expect(cancelledOrder?.status).toBe("cancelled");
  });
});

describe("Direct Supabase env resolution & secret isolation", () => {
  it("resolves standard SUPABASE_ANON_KEY + project_id and never exposes service role key in boot script", async () => {
    const prevAnon = process.env["SUPABASE_ANON_KEY"];
    const prevService = process.env["SUPABASE_SERVICE_ROLE_KEY"];
    const prevDb = process.env["SUPABASE_DB_URL"];
    try {
      process.env["SUPABASE_ANON_KEY"] = "eyJ.test.anon-key";
      process.env["SUPABASE_SERVICE_ROLE_KEY"] = "super-secret-service-role-key";
      process.env["SUPABASE_DB_URL"] = "postgresql://postgres:pw@db.vnilfwaluniytbqqakvd.supabase.co:5432/postgres";

      const {
        resolvePublicSupabaseConfig,
        resolveServerSupabaseAdminConfig,
        resolveDatabaseMigrationUrl,
        buildPublicEnvBootScript,
      } = await import("@/integrations/supabase/env");

      const pub = resolvePublicSupabaseConfig();
      expect(pub.projectId).toBe("vnilfwaluniytbqqakvd");
      expect(pub.url).toBe("https://vnilfwaluniytbqqakvd.supabase.co");
      expect(pub.anonKey).toBe("eyJ.test.anon-key");

      const admin = resolveServerSupabaseAdminConfig();
      expect(admin.url).toBe("https://vnilfwaluniytbqqakvd.supabase.co");
      expect(admin.serviceRoleKey).toBe("super-secret-service-role-key");

      expect(resolveDatabaseMigrationUrl()).toContain("db.vnilfwaluniytbqqakvd.supabase.co");

      const script = buildPublicEnvBootScript(pub);
      expect(script).toContain("https://vnilfwaluniytbqqakvd.supabase.co");
      expect(script).toContain("eyJ.test.anon-key");
      expect(script).not.toContain("super-secret-service-role-key");
    } finally {
      if (prevAnon === undefined) delete process.env["SUPABASE_ANON_KEY"];
      else process.env["SUPABASE_ANON_KEY"] = prevAnon;
      if (prevService === undefined) delete process.env["SUPABASE_SERVICE_ROLE_KEY"];
      else process.env["SUPABASE_SERVICE_ROLE_KEY"] = prevService;
      if (prevDb === undefined) delete process.env["SUPABASE_DB_URL"];
      else process.env["SUPABASE_DB_URL"] = prevDb;
    }
  });
});

describe("8-stage order tracking & honest GPS map", () => {
  it("maps order statuses across all 8 verified stages without prematurely claiming delivered", async () => {
    const { EIGHT_ORDER_STAGES, mapOrderToEightStages } = await import("@/lib/format");
    expect(EIGHT_ORDER_STAGES).toHaveLength(8);
    expect(EIGHT_ORDER_STAGES.map((s) => s.label)).toEqual([
      "Order placed",
      "Awaiting supplier confirmation",
      "Order confirmed",
      "Preparing order",
      "Rider assigned",
      "Rider picked up order",
      "Out for delivery",
      "Delivered",
    ]);

    expect(mapOrderToEightStages("pending").activeIndex).toBe(0);
    expect(mapOrderToEightStages("pending_review").activeIndex).toBe(1);
    expect(mapOrderToEightStages("confirmed").activeIndex).toBe(2);
    expect(mapOrderToEightStages("processing").activeIndex).toBe(3);
    expect(mapOrderToEightStages("ready_for_dispatch").activeIndex).toBe(4);
    expect(mapOrderToEightStages("processing", { assignmentStatus: "picked_up" }).activeIndex).toBe(5);
    expect(mapOrderToEightStages("out_for_delivery").activeIndex).toBe(6);

    // Must NOT claim Delivered until order status itself is verified delivered or completed
    expect(mapOrderToEightStages("out_for_delivery", { assignmentStatus: "delivered" }).activeIndex).toBe(6);
    expect(mapOrderToEightStages("delivered").activeIndex).toBe(7);
    expect(mapOrderToEightStages("completed").activeIndex).toBe(7);
    expect(mapOrderToEightStages("cancelled").cancelled).toBe(true);
  });

  it("never renders fake GPS coordinates when live coordinates are absent", async () => {
    const { DeliveryTrackingMap } = await import("@/components/site/DeliveryTrackingMap");
    const emptyHtml = renderToStaticMarkup(
      createElement(DeliveryTrackingMap, { lat: null, lng: null, areaLabel: "Kololo, Kampala" }),
    );
    expect(emptyHtml).toContain("Live map unavailable yet");
    expect(emptyHtml).not.toContain("<iframe");

    const zeroHtml = renderToStaticMarkup(
      createElement(DeliveryTrackingMap, { lat: 0, lng: 0, areaLabel: "Kololo, Kampala" }),
    );
    expect(zeroHtml).toContain("Live map unavailable yet");
    expect(zeroHtml).not.toContain("<iframe");

    const liveHtml = renderToStaticMarkup(
      createElement(DeliveryTrackingMap, { lat: 0.3476, lng: 32.5825, areaLabel: "Kololo, Kampala" }),
    );
    expect(liveHtml).toContain("<iframe");
    expect(liveHtml).toContain("0.34760, 32.58250");
  });
});

