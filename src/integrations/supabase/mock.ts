import type { JwtPayload, Session, User } from "@supabase/supabase-js";
import type { Database } from "./types";

type Row = Record<string, unknown>;

const nowIso = () => new Date().toISOString();

const CATEGORIES: Row[] = [
  { id: "cat-1", name: "Fashion & Clothing", slug: "fashion-clothing", icon: "👕", parent_id: null, sort_order: 1, created_at: nowIso() },
  { id: "cat-2", name: "Shoes & Footwear", slug: "shoes-footwear", icon: "👟", parent_id: null, sort_order: 2, created_at: nowIso() },
  { id: "cat-3", name: "Electronics", slug: "electronics", icon: "📱", parent_id: null, sort_order: 3, created_at: nowIso() },
  { id: "cat-4", name: "Accessories", slug: "accessories", icon: "🎧", parent_id: null, sort_order: 4, created_at: nowIso() },
  { id: "cat-5", name: "Bags & Luggage", slug: "bags-luggage", icon: "🎒", parent_id: null, sort_order: 5, created_at: nowIso() },
  { id: "cat-6", name: "Beauty & Personal Care", slug: "beauty-personal-care", icon: "🧴", parent_id: null, sort_order: 6, created_at: nowIso() },
  { id: "cat-7", name: "Home & Living", slug: "home-living", icon: "🪴", parent_id: null, sort_order: 7, created_at: nowIso() },
  { id: "cat-8", name: "Sports & Fitness", slug: "sports-fitness", icon: "🏀", parent_id: null, sort_order: 8, created_at: nowIso() },
  { id: "cat-9", name: "Books & Stationery", slug: "books-stationery", icon: "📚", parent_id: null, sort_order: 9, created_at: nowIso() },
  { id: "cat-10", name: "Groceries & Food", slug: "groceries-food", icon: "🛍️", parent_id: null, sort_order: 10, created_at: nowIso() },
  { id: "cat-11", name: "Baby & Children", slug: "baby-children", icon: "🧸", parent_id: null, sort_order: 11, created_at: nowIso() },
];

const DELIVERY_ZONES: Row[] = [
  { id: "zone-1", name: "Kampala Central", region: "Greater Kampala", fee: 5000, free_over: 150000, eta_text: "Same day", active: true, sort_order: 1, created_at: nowIso() },
  { id: "zone-2", name: "Ntinda, Nakawa & Bugolobi", region: "Greater Kampala", fee: 7000, free_over: 180000, eta_text: "1–2 days", active: true, sort_order: 2, created_at: nowIso() },
  { id: "zone-3", name: "Entebbe, Kira & Wakiso", region: "Greater Kampala", fee: 12000, free_over: 250000, eta_text: "1–2 days", active: true, sort_order: 3, created_at: nowIso() },
];

const EMAIL_TEMPLATES: Row[] = [
  { key: "welcome_verification", name: "Welcome & Verification", subject: "Welcome to Glavebox — Shop · Discover · Grow", description: "Sent after registration / email verification", enabled: true, updated_at: nowIso() },
  { key: "password_changed", name: "Password Change Confirmation", subject: "Your Glavebox password was changed", description: "Security notice when a password is updated", enabled: true, updated_at: nowIso() },
  { key: "order_placed", name: "Order Placed", subject: "Order received — Glavebox", description: "Sent immediately after checkout", enabled: true, updated_at: nowIso() },
  { key: "order_confirmed", name: "Order Confirmed", subject: "Order confirmed — ready for payment", description: "Sent when staff confirm availability and final price", enabled: true, updated_at: nowIso() },
  { key: "payment_verified", name: "Payment Verified", subject: "Payment verified", description: "Sent ONLY after payment provider verification", enabled: true, updated_at: nowIso() },
  { key: "payment_failed", name: "Payment Failed", subject: "Payment could not be completed", description: "Sent when provider reports failed payment", enabled: true, updated_at: nowIso() },
  { key: "order_processing", name: "Order Processing", subject: "Order is being processed", description: "Sent during sourcing/packing", enabled: true, updated_at: nowIso() },
  { key: "order_dispatched", name: "Order Dispatched", subject: "Order is ready for dispatch", description: "Sent when assigned for rider dispatch", enabled: true, updated_at: nowIso() },
  { key: "order_out_for_delivery", name: "Out for Delivery", subject: "Order is out for delivery", description: "Sent when rider departs", enabled: true, updated_at: nowIso() },
  { key: "order_delivered", name: "Order Delivered", subject: "Order delivered — thank you!", description: "Sent upon delivery completion", enabled: true, updated_at: nowIso() },
  { key: "order_cancelled", name: "Order Cancelled", subject: "Order cancelled", description: "Sent when an order is cancelled", enabled: true, updated_at: nowIso() },
  { key: "refund_processed", name: "Refund Processed", subject: "Refund processed", description: "Sent when finance approves a refund", enabled: true, updated_at: nowIso() },
  { key: "supplier_application_received", name: "Supplier Application Received", subject: "Supplier application received", description: "Confirmation to prospective seller/supplier", enabled: true, updated_at: nowIso() },
  { key: "supplier_approved", name: "Supplier Approved", subject: "Your supplier account is approved", description: "Sent when admin approves a supplier", enabled: true, updated_at: nowIso() },
  { key: "supplier_rejected", name: "Supplier Rejected", subject: "Update on your supplier application", description: "Sent when application is declined", enabled: true, updated_at: nowIso() },
];

const ROLE_PERMISSIONS: Row[] = [
  { id: "rp-1", role: "super_admin", permission: "*", description: "Full platform access" },
  { id: "rp-2", role: "admin", permission: "overview,orders,products,categories,inventory,customers,suppliers,payments,deliveries,marketing,support,emails,reports,team,settings", description: "Full store administration" },
  { id: "rp-3", role: "order_manager", permission: "overview,orders,deliveries", description: "Manage orders and delivery assignments" },
  { id: "rp-4", role: "product_manager", permission: "overview,products,categories,inventory", description: "Manage catalog, pricing and stock" },
  { id: "rp-5", role: "supplier_manager", permission: "overview,suppliers", description: "Manage suppliers and seller applications" },
  { id: "rp-6", role: "finance_manager", permission: "overview,payments,transactions,reports", description: "Inspect payments, reconcile orders and refunds" },
  { id: "rp-7", role: "support_manager", permission: "overview,customers,support,reviews", description: "Manage tickets, messages and reviews" },
  { id: "rp-8", role: "delivery_manager", permission: "overview,deliveries,delivery_partners", description: "Manage riders and delivery tracking" },
];

const globalStoreKey = "__GLAVEBOX_MOCK_DB__";
type StoreShape = {
  tables: Record<string, Row[]>;
  orderSeq: number;
  session: Session | null;
};

function getStore(): StoreShape {
  const g = globalThis as Record<string, unknown>;
  if (!g[globalStoreKey]) {
    g[globalStoreKey] = {
      orderSeq: 1001,
      session: null,
      tables: {
        categories: [...CATEGORIES],
        delivery_zones: [...DELIVERY_ZONES],
        delivery_partners: [
          { id: "dp-1", name: "Kampala Express Boda", phone: "+256700111222", email: "dispatch@glavebox.com", method_type: "boda_boda", vehicle_plate: "UFA 412B", active: true, current_lat: 0.3476, current_lng: 32.5825, created_at: nowIso() },
        ],
        delivery_fees: [],
        delivery_assignments: [],
        delivery_tracking_events: [],
        products: [],
        product_sourcing: [],
        product_variations: [],
        product_images: [],
        product_attributes: [],
        product_inventory: [],
        product_tags: [],
        product_reviews: [],
        product_questions: [],
        suppliers: [],
        supplier_contacts: [],
        supplier_products: [],
        supplier_price_lists: [],
        supplier_documents: [],
        supplier_orders: [],
        supplier_performance: [],
        user_roles: [],
        role_permissions: [...ROLE_PERMISSIONS],
        profiles: [],
        user_preferences: [],
        addresses: [],
        wishlist_items: [],
        cart_items: [],
        cart_lines: [],
        discount_codes: [],
        promotions: [],
        promotional_banners: [],
        announcements: [],
        newsletter_subscribers: [],
        notifications: [],
        notification_preferences: [],
        orders: [],
        order_items: [],
        order_events: [],
        payments: [],
        payment_transactions: [],
        refunds: [],
        cancellations: [],
        seller_applications: [],
        contact_messages: [],
        support_tickets: [],
        admin_notifications: [],
        system_settings: [
          { key: "storefront", value: { store_name: "Glavebox", support_email: "support@glavebox.com", currency: "UGX", install_banner_enabled: true }, updated_at: nowIso() },
        ],
        storefront_settings: [
          { id: true, cash_on_delivery_enabled: true, mobile_money_enabled: true, airtel_money_enabled: true, card_enabled: true, cancellation_enabled: true, updated_at: nowIso() },
        ],
        email_templates: [...EMAIL_TEMPLATES],
        email_logs: [],
        admin_audit_logs: [],
      },
    } satisfies StoreShape;
  }
  return g[globalStoreKey] as StoreShape;
}

const SESSION_STORAGE_KEY = "gb_mock_session_v1";
const authListeners = new Set<(event: string, session: Session | null) => void>();

function loadPersistedSession(): Session | null {
  const store = getStore();
  if (store.session) return store.session;
  if (typeof window !== "undefined") {
    try {
      const raw = localStorage.getItem(SESSION_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Session;
        store.session = parsed;
        return parsed;
      }
    } catch {
      // ignore storage errors
    }
  }
  return null;
}

function saveSession(session: Session | null) {
  const store = getStore();
  store.session = session;
  if (typeof window !== "undefined") {
    try {
      if (session) localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
      else localStorage.removeItem(SESSION_STORAGE_KEY);
    } catch {
      // ignore storage errors
    }
  }
}

function notifyAuth(event: string, session: Session | null) {
  for (const cb of authListeners) {
    try {
      cb(event, session);
    } catch {
      // ignore listener errors
    }
  }
}

export function decodeMockBearerToken(token: string): { sub: string; email: string } | null {
  if (!token.startsWith("mock.")) return null;
  try {
    const encoded = token.slice(5).split(".")[0] ?? "";
    const json =
      typeof atob === "function"
        ? atob(encoded)
        : Buffer.from(encoded, "base64").toString("utf-8");
    const parsed = JSON.parse(json) as { sub?: string; email?: string };
    if (parsed.sub && parsed.email) return { sub: parsed.sub, email: parsed.email };
  } catch {
    return null;
  }
  return null;
}

function encodeMockBearerToken(sub: string, email: string): string {
  const raw = JSON.stringify({ sub, email });
  const b64 =
    typeof btoa === "function"
      ? btoa(raw)
      : Buffer.from(raw, "utf-8").toString("base64");
  return `mock.${b64}.sig`;
}

function hydrateRow(table: string, row: Row, selectCols?: string): Row {
  const { tables } = getStore();
  const copy: Row = { ...row };
  if (table === "products" && selectCols?.includes("categories(")) {
    const cat = tables["categories"]?.find((c) => c["id"] === row["category_id"]);
    copy["categories"] = cat ? { name: cat["name"], slug: cat["slug"] } : null;
  }
  if ((table === "cart_items" || table === "wishlist_items") && selectCols?.includes("products(")) {
    const prod = tables["products"]?.find((p) => p["id"] === row["product_id"]);
    copy["products"] = prod ? hydrateRow("products", prod, "categories(name,slug)") : null;
  }
  if (table === "orders") {
    if (selectCols?.includes("order_items(")) {
      const items = (tables["order_items"] ?? []).filter((i) => i["order_id"] === row["id"]);
      copy["order_items"] = selectCols.includes("order_items(count)") ? [{ count: items.length }] : items;
    }
    if (selectCols?.includes("order_events(")) {
      copy["order_events"] = (tables["order_events"] ?? []).filter((e) => e["order_id"] === row["id"]);
    }
  }
  if (table === "delivery_assignments") {
    const ord = tables["orders"]?.find((o) => o["id"] === row["order_id"]);
    const dp = tables["delivery_partners"]?.find((p) => p["id"] === row["partner_id"]);
    if (selectCols?.includes("orders(")) copy["orders"] = ord ?? null;
    if (selectCols?.includes("delivery_partners(")) copy["delivery_partners"] = dp ?? null;
  }
  return copy;
}

function matchesOr(row: Row, expr: string): boolean {
  const parts = expr.split(",");
  return parts.some((part) => {
    const m = /^([^.]+)\.ilike\.%(.*)%$/i.exec(part.trim());
    if (!m) return false;
    const field = m[1];
    const needle = (m[2] ?? "").toLowerCase();
    if (!field) return false;
    const val = String(row[field] ?? "").toLowerCase();
    return val.includes(needle);
  });
}

function createQueryBuilder(table: string) {
  const filters: Array<(row: Row) => boolean> = [];
  const orders: Array<{ col: string; ascending: boolean }> = [];
  let maxRows: number | undefined;
  let selectCols: string | undefined;
  let headOnly = false;
  let countMode: string | undefined;
  let op: "select" | "insert" | "update" | "upsert" | "delete" = "select";
  let payload: Row | Row[] | undefined;
  let expectSingle: "single" | "maybeSingle" | null = null;

  const exec = async (): Promise<{ data: unknown; count?: number | null; error: null | { message: string; code?: string } }> => {
    const { tables } = getStore();
    const list = (tables[table] ??= []);

    if (op === "insert" && payload) {
      const items = Array.isArray(payload) ? payload : [payload];
      const inserted = items.map((item) => ({
        id: (item["id"] as string | undefined) ?? crypto.randomUUID(),
        created_at: nowIso(),
        updated_at: nowIso(),
        ...item,
      }));
      list.push(...inserted);
      const out = expectSingle ? (inserted[0] ?? null) : inserted;
      return { data: out, error: null };
    }

    if (op === "upsert" && payload) {
      const items = Array.isArray(payload) ? payload : [payload];
      for (const item of items) {
        const idx = list.findIndex(
          (r) =>
            (item["id"] !== undefined && r["id"] === item["id"]) ||
            (item["key"] !== undefined && r["key"] === item["key"]) ||
            (item["product_id"] !== undefined && table === "product_sourcing" && r["product_id"] === item["product_id"]) ||
            (item["user_id"] !== undefined && item["product_id"] !== undefined && r["user_id"] === item["user_id"] && r["product_id"] === item["product_id"]),
        );
        if (idx >= 0) {
          list[idx] = { ...list[idx], ...item, updated_at: nowIso() };
        } else {
          list.push({ id: crypto.randomUUID(), created_at: nowIso(), updated_at: nowIso(), ...item });
        }
      }
      return { data: items, error: null };
    }

    if (op === "update" && payload && !Array.isArray(payload)) {
      const updated: Row[] = [];
      for (let i = 0; i < list.length; i++) {
        const row = list[i];
        if (row && filters.every((f) => f(row))) {
          list[i] = { ...row, ...payload, updated_at: nowIso() };
          updated.push(list[i]!);
          if (table === "orders" && payload["status"] && payload["status"] !== row["status"]) {
            tables["order_events"]?.push({
              id: crypto.randomUUID(),
              order_id: row["id"],
              status: payload["status"],
              note: String(payload["customer_message"] ?? ""),
              created_at: nowIso(),
            });
          }
          if (table === "seller_applications" && payload["status"] === "approved" && row["user_id"]) {
            const hasSeller = tables["user_roles"]?.some((ur) => ur["user_id"] === row["user_id"] && ur["role"] === "seller");
            if (!hasSeller) {
              tables["user_roles"]?.push({ id: crypto.randomUUID(), user_id: row["user_id"], role: "seller", created_at: nowIso() });
            }
          }
        }
      }
      return { data: expectSingle ? (updated[0] ?? null) : updated, error: null };
    }

    if (op === "delete") {
      tables[table] = list.filter((row) => !filters.every((f) => f(row)));
      return { data: [], error: null };
    }

    const filtered = list.filter((row) => filters.every((f) => f(row)));
    const totalCount = filtered.length;
    if (headOnly && countMode) {
      return { data: null, count: totalCount, error: null };
    }

    let res = filtered.map((r) => hydrateRow(table, r, selectCols));
    for (const o of [...orders].reverse()) {
      res.sort((a, b) => {
        const av = a[o.col];
        const bv = b[o.col];
        if (av === bv) return 0;
        if (av == null) return o.ascending ? -1 : 1;
        if (bv == null) return o.ascending ? 1 : -1;
        const cmp = av < bv ? -1 : 1;
        return o.ascending ? cmp : -cmp;
      });
    }
    if (maxRows !== undefined) res = res.slice(0, maxRows);
    if (expectSingle === "maybeSingle") return { data: res[0] ?? null, count: countMode ? totalCount : null, error: null };
    if (expectSingle === "single") {
      if (!res[0]) return { data: null, error: { message: "Row not found" } };
      return { data: res[0], error: null };
    }
    return { data: res, count: countMode ? totalCount : null, error: null };
  };

  const builder: Record<string, unknown> = {
    select(cols?: string, opts?: { count?: string; head?: boolean }) {
      selectCols = cols;
      countMode = opts?.count;
      headOnly = Boolean(opts?.head);
      return builder;
    },
    insert(data: Row | Row[]) {
      op = "insert";
      payload = data;
      return builder;
    },
    update(data: Row) {
      op = "update";
      payload = data;
      return builder;
    },
    upsert(data: Row | Row[]) {
      op = "upsert";
      payload = data;
      return builder;
    },
    delete() {
      op = "delete";
      return builder;
    },
    eq(col: string, val: unknown) {
      filters.push((r) => r[col] === val);
      return builder;
    },
    neq(col: string, val: unknown) {
      filters.push((r) => r[col] !== val);
      return builder;
    },
    in(col: string, vals: unknown[]) {
      filters.push((r) => vals.includes(r[col]));
      return builder;
    },
    not(col: string, operator: string, val: unknown) {
      if (operator === "is" && val === null) {
        filters.push((r) => r[col] !== null && r[col] !== undefined);
      }
      return builder;
    },
    or(expr: string) {
      filters.push((r) => matchesOr(r, expr));
      return builder;
    },
    order(col: string, opts?: { ascending?: boolean }) {
      orders.push({ col, ascending: opts?.ascending !== false });
      return builder;
    },
    limit(n: number) {
      maxRows = n;
      return builder;
    },
    maybeSingle() {
      expectSingle = "maybeSingle";
      return exec();
    },
    single() {
      expectSingle = "single";
      return exec();
    },
    then<TResult1 = unknown, TResult2 = never>(
      onfulfilled?: ((value: { data: unknown; count?: number | null; error: null | { message: string; code?: string } }) => TResult1 | PromiseLike<TResult1>) | null,
      onrejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null,
    ) {
      return exec().then(onfulfilled, onrejected);
    },
  };

  return builder;
}

function makeSession(email: string, meta?: Record<string, unknown>): Session {
  const { tables } = getStore();
  const id = `mock-user-${email.toLowerCase().replace(/[^a-z0-9]/g, "-")}`;
  const user: User = {
    id,
    email,
    app_metadata: {},
    user_metadata: meta ?? {},
    aud: "authenticated",
    created_at: nowIso(),
  } as User;

  if (!tables["profiles"]?.some((p) => p["id"] === id)) {
    tables["profiles"]?.push({
      id,
      email,
      full_name: String(meta?.["full_name"] ?? email.split("@")[0] ?? "Glavebox User"),
      phone: String(meta?.["phone"] ?? ""),
      account_status: "active",
      customer_type: "retail",
      created_at: nowIso(),
      updated_at: nowIso(),
    });
  }

  return {
    access_token: encodeMockBearerToken(id, email),
    refresh_token: "mock-refresh-token",
    expires_in: 3600,
    token_type: "bearer",
    user,
  };
}

export function createMockSupabaseClient() {
  return {
    from(table: string) {
      return createQueryBuilder(table);
    },
    async rpc(fn: string, args?: Record<string, unknown>) {
      const store = getStore();
      const { tables } = store;
      const session = loadPersistedSession();

      if (fn === "admin_exists") {
        const exists = (tables["user_roles"] ?? []).some((r) => ["super_admin", "admin"].includes(String(r["role"])));
        return { data: exists, error: null };
      }
      if (fn === "claim_first_admin") {
        if (!session?.user) return { data: false, error: null };
        const hasAdmin = (tables["user_roles"] ?? []).some((r) => ["super_admin", "admin"].includes(String(r["role"])));
        if (hasAdmin) return { data: false, error: null };
        tables["user_roles"]?.push({ id: crypto.randomUUID(), user_id: session.user.id, role: "admin", created_at: nowIso() });
        return { data: true, error: null };
      }
      if (fn === "discount_amount") {
        const code = String(args?.["_code"] ?? "").trim().toUpperCase();
        const subtotal = Number(args?.["_subtotal"] ?? 0);
        const dc = (tables["discount_codes"] ?? []).find((d) => String(d["code"]).toUpperCase() === code && d["active"]);
        if (!dc || subtotal < Number(dc["min_order"] ?? 0)) return { data: null, error: null };
        const val = Number(dc["value"] ?? 0);
        const amount = dc["kind"] === "percent" ? Math.min(subtotal, Math.floor((subtotal * Math.min(val, 100)) / 100)) : Math.min(subtotal, val);
        return { data: amount, error: null };
      }
      if (fn === "place_order") {
        if (!session?.user) return { data: null, error: { message: "Please sign in to place an order" } };
        const uid = session.user.id;
        const checkoutKey = args?.["_checkout_key"] ? String(args["_checkout_key"]) : "";
        if (checkoutKey) {
          const existing = (tables["orders"] ?? []).find((o) => o["user_id"] === uid && o["checkout_key"] === checkoutKey);
          if (existing) return { data: existing["order_number"], error: null };
        }
        const zone = (tables["delivery_zones"] ?? []).find((z) => z["id"] === args?.["_zone_id"] && z["active"]);
        if (!zone) return { data: null, error: { message: "Choose a delivery area we serve" } };
        const cart = (tables["cart_items"] ?? []).filter((c) => c["user_id"] === uid);
        if (!cart.length) return { data: null, error: { message: "Your cart is empty" } };
        let sub = 0;
        const items: Row[] = [];
        for (const c of cart) {
          const p = (tables["products"] ?? []).find((pr) => pr["id"] === c["product_id"]);
          if (!p) continue;
          const qty = Number(c["quantity"] ?? 1);
          sub += Number(p["price"] ?? 0) * qty;
          items.push({ id: crypto.randomUUID(), product_id: p["id"], seller_id: p["seller_id"] ?? null, name: p["name"], image_url: p["image_url"], unit_price: p["price"], quantity: qty, created_at: nowIso() });
        }
        const rawCode = String(args?.["_code"] ?? "").trim().toUpperCase();
        let discountAmt = 0;
        if (rawCode) {
          const dc = (tables["discount_codes"] ?? []).find((d) => String(d["code"]).toUpperCase() === rawCode && d["active"]);
          if (dc && sub >= Number(dc["min_order"] ?? 0)) {
            const val = Number(dc["value"] ?? 0);
            discountAmt = dc["kind"] === "percent" ? Math.min(sub, Math.floor((sub * Math.min(val, 100)) / 100)) : Math.min(sub, val);
          }
        }
        const fee = zone["free_over"] != null && sub >= Number(zone["free_over"]) ? 0 : Number(zone["fee"] ?? 0);
        const orderNumber = `GB-${new Date().getFullYear()}-${store.orderSeq++}`;
        const orderId = crypto.randomUUID();
        tables["orders"]?.push({
          id: orderId,
          order_number: orderNumber,
          checkout_key: checkoutKey || null,
          user_id: uid,
          status: "pending_review",
          payment_status: "unpaid",
          payment_method: String(args?.["_payment_method"] ?? "mobile_money"),
          subtotal: sub,
          delivery_fee: fee,
          discount: discountAmt,
          total: Math.max(0, sub - discountAmt + fee),
          discount_code: rawCode || null,
          zone_id: zone["id"],
          zone_name: zone["name"],
          recipient: String(args?.["_recipient"] ?? ""),
          phone: String(args?.["_phone"] ?? ""),
          area: String(args?.["_area"] ?? ""),
          address_details: String(args?.["_details"] ?? ""),
          customer_notes: String(args?.["_notes"] ?? ""),
          customer_message: "",
          internal_notes: "",
          delivery_person: "",
          delivery_notes: "",
          delivered_at: null,
          created_at: nowIso(),
          updated_at: nowIso(),
        });
        for (const it of items) {
          tables["order_items"]?.push({ ...it, order_id: orderId });
        }
        tables["order_events"]?.push({
          id: crypto.randomUUID(),
          order_id: orderId,
          status: "pending_review",
          note: "Order received. We are confirming availability with our suppliers.",
          created_at: nowIso(),
        });
        tables["cart_items"] = (tables["cart_items"] ?? []).filter((c) => c["user_id"] !== uid);
        return { data: orderNumber, error: null };
      }
      if (fn === "cancel_own_order") {
        const order = (tables["orders"] ?? []).find((o) => o["id"] === args?.["_order_id"]);
        if (!order) return { data: null, error: { message: "Order not found" } };
        if (order["status"] !== "pending_review") {
          return { data: null, error: { message: "Only pending orders can be cancelled online." } };
        }
        order["status"] = "cancelled";
        order["customer_message"] = "Cancelled by the customer.";
        tables["order_events"]?.push({
          id: crypto.randomUUID(),
          order_id: order["id"],
          status: "cancelled",
          note: "Cancelled by customer",
          created_at: nowIso(),
        });
        return { data: order["order_number"], error: null };
      }
      return { data: null, error: null };
    },
    auth: {
      async getSession() {
        return { data: { session: loadPersistedSession() }, error: null };
      },
      async getUser() {
        const s = loadPersistedSession();
        return { data: { user: s?.user ?? null }, error: null };
      },
      async getClaims() {
        const s = loadPersistedSession();
        return {
          data: s ? { claims: { sub: s.user.id, email: s.user.email } as JwtPayload } : null,
          error: null,
        };
      },
      onAuthStateChange(cb: (event: string, session: Session | null) => void) {
        authListeners.add(cb);
        return {
          data: {
            subscription: {
              unsubscribe: () => {
                authListeners.delete(cb);
              },
            },
          },
        };
      },
      async signInWithPassword({ email }: { email: string; password?: string }) {
        const session = makeSession(email);
        saveSession(session);
        notifyAuth("SIGNED_IN", session);
        return { data: { session, user: session.user }, error: null };
      },
      async signUp({ email, options }: { email: string; password?: string; options?: { data?: Record<string, unknown> } }) {
        const session = makeSession(email, options?.data);
        saveSession(session);
        notifyAuth("SIGNED_IN", session);
        return { data: { session, user: session.user }, error: null };
      },
      async signOut() {
        saveSession(null);
        notifyAuth("SIGNED_OUT", null);
        return { error: null };
      },
      async resetPasswordForEmail() {
        return { data: {}, error: null };
      },
      async updateUser() {
        const s = loadPersistedSession();
        return { data: { user: s?.user ?? null }, error: null };
      },
    },
    storage: {
      from(_bucket: string) {
        return {
          async createSignedUrl(path: string) {
            return { data: { signedUrl: path }, error: null };
          },
          async upload(path: string) {
            return { data: { path }, error: null };
          },
        };
      },
    },
  } as unknown as ReturnType<typeof import("@supabase/supabase-js").createClient<Database>>;
}
