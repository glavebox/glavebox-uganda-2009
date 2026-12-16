import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { formatUGX } from "@/lib/format";
import { StatusBadge } from "@/components/site/OrderTimeline";
import { panel } from "@/components/site/Empty";

export function AdminOverview() {
  const { isManager } = useAuth();
  const q = useQuery({
    queryKey: ["admin-overview-full"],
    queryFn: async () => {
      const [ordersRes, productsRes, customersRes, suppliersRes, txRes] = await Promise.all([
        supabase.from("orders").select("id,order_number,recipient,total,status,payment_status,delivery_fee,discount,created_at,order_items(product_id,name,quantity,unit_price)").order("created_at", { ascending: false }).limit(500),
        supabase.from("products").select("id,name,price,stock_qty,status,availability").limit(500),
        supabase.from("profiles").select("id", { count: "exact", head: true }),
        supabase.from("suppliers" as never).select("id", { count: "exact", head: true }),
        supabase.from("payment_transactions" as never).select("id,tx_ref,amount,status,provider,created_at").order("created_at", { ascending: false }).limit(8),
      ]);

      let costs: Record<string, number> = {};
      if (isManager) {
        const { data } = await supabase.from("product_sourcing").select("product_id,supplier_cost");
        costs = Object.fromEntries((data ?? []).map((r) => [r.product_id, r.supplier_cost ?? 0]));
      }

      const orders = (ordersRes.data ?? []) as Array<{
        id: string;
        order_number: string;
        recipient: string;
        total: number;
        status: string;
        payment_status: string;
        delivery_fee: number;
        created_at: string;
        order_items: Array<{ product_id: string | null; name: string; quantity: number; unit_price: number }>;
      }>;
      const products = (productsRes.data ?? []) as Array<{
        id: string;
        name: string;
        price: number;
        stock_qty: number | null;
        status: string;
        availability: string;
      }>;

      const paid = orders.filter((o) => o.payment_status === "paid" && o.status !== "cancelled" && o.status !== "refunded");
      const revenue = paid.reduce((a, o) => a + o.total, 0);
      const supplierCost = paid.reduce(
        (a, o) => a + o.order_items.reduce((b, i) => b + (costs[i.product_id ?? ""] ?? 0) * i.quantity, 0),
        0,
      );

      const byDay = new Map<string, { day: string; revenue: number; orders: number }>();
      for (const o of orders) {
        const day = o.created_at.slice(0, 10);
        const cur = byDay.get(day) ?? { day, revenue: 0, orders: 0 };
        cur.orders += 1;
        if (o.payment_status === "paid" && o.status !== "cancelled") cur.revenue += o.total;
        byDay.set(day, cur);
      }
      const trends = Array.from(byDay.values()).sort((a, b) => a.day.localeCompare(b.day)).slice(-14);

      const productSales = new Map<string, { name: string; units: number; revenue: number }>();
      for (const o of orders) {
        if (o.status === "cancelled") continue;
        for (const it of o.order_items) {
          const k = it.name;
          const cur = productSales.get(k) ?? { name: k, units: 0, revenue: 0 };
          cur.units += it.quantity;
          cur.revenue += it.unit_price * it.quantity;
          productSales.set(k, cur);
        }
      }
      const bestSellers = Array.from(productSales.values()).sort((a, b) => b.units - a.units).slice(0, 6);

      return {
        revenue,
        supplierCost,
        deliveryTotal: paid.reduce((a, o) => a + o.delivery_fee, 0),
        totalOrders: orders.length,
        pendingOrders: orders.filter((o) => ["pending", "pending_review", "awaiting_payment", "confirmed"].includes(o.status)).length,
        completedOrders: orders.filter((o) => ["delivered", "completed"].includes(o.status)).length,
        cancelledOrders: orders.filter((o) => o.status === "cancelled").length,
        totalCustomers: customersRes.count ?? 0,
        registeredSuppliers: suppliersRes.count ?? 0,
        activeProducts: products.filter((p) => p.status === "published").length,
        lowStockProducts: products.filter((p) => p.stock_qty !== null && p.stock_qty <= 5).length,
        awaitingApproval: products.filter((p) => p.status === "pending").length,
        recentOrders: orders.slice(0, 6),
        recentTransactions: (txRes.data ?? []) as Array<{ id: string; tx_ref: string; amount: number; status: string; provider: string; created_at: string }>,
        trends,
        bestSellers,
      };
    },
  });

  if (q.isLoading || !q.data) return <div className="h-64 animate-pulse rounded-2xl bg-muted" />;
  const d = q.data;

  const kpis = [
    { l: "Total revenue (paid)", v: formatUGX(d.revenue), tone: "text-brand-red" },
    { l: "Total orders", v: d.totalOrders },
    { l: "Pending orders", v: d.pendingOrders, tone: d.pendingOrders > 0 ? "text-warning" : "" },
    { l: "Completed orders", v: d.completedOrders, tone: "text-success" },
    { l: "Cancelled orders", v: d.cancelledOrders },
    { l: "Total customers", v: d.totalCustomers },
    { l: "Registered suppliers", v: d.registeredSuppliers },
    { l: "Active products", v: d.activeProducts },
    { l: "Low-stock products", v: d.lowStockProducts, tone: d.lowStockProducts > 0 ? "text-destructive" : "" },
    { l: "Awaiting approval", v: d.awaitingApproval, tone: d.awaitingApproval > 0 ? "text-brand-blue" : "" },
  ];

  return (
    <div className="grid gap-5">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {kpis.map((k) => (
          <div key={k.l} className={panel}>
            <div className="text-xs text-muted-foreground">{k.l}</div>
            <div className={`mt-1 text-2xl font-extrabold tracking-tight ${k.tone ?? ""}`}>{k.v}</div>
          </div>
        ))}
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <div className={panel}>
          <h2 className="mb-3 text-base font-extrabold">Sales & order trends</h2>
          {d.trends.length === 0 ? (
            <p className="py-12 text-center text-sm text-muted-foreground">Order and revenue trends will appear here as orders arrive.</p>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={d.trends}>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                  <XAxis dataKey="day" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip formatter={(val: number, name: string) => [name === "revenue" ? formatUGX(val) : val, name === "revenue" ? "Revenue" : "Orders"]} />
                  <Bar dataKey="revenue" fill="#e11d48" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className={panel}>
          <h2 className="mb-3 text-base font-extrabold">Best-selling products</h2>
          {d.bestSellers.length === 0 ? (
            <p className="py-12 text-center text-sm text-muted-foreground">No completed product sales recorded yet.</p>
          ) : (
            <div className="divide-y">
              {d.bestSellers.map((b) => (
                <div key={b.name} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                  <span className="min-w-0 truncate font-semibold">{b.name}</span>
                  <span className="shrink-0 text-xs text-muted-foreground">{b.units} sold · {formatUGX(b.revenue)}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <div className={panel}>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-base font-extrabold">Recent orders</h2>
            <Link to="/admin" search={{ tab: "orders" }} className="text-xs font-bold text-brand-blue">View all →</Link>
          </div>
          {d.recentOrders.length === 0 ? (
            <p className="py-6 text-sm text-muted-foreground">No orders placed yet.</p>
          ) : (
            <div className="divide-y">
              {d.recentOrders.map((o) => (
                <div key={o.id} className="flex items-center justify-between gap-2 py-2.5 text-sm">
                  <div className="min-w-0">
                    <b className="block truncate">{o.order_number} · {o.recipient}</b>
                    <span className="text-xs text-muted-foreground">{formatUGX(o.total)} · {new Date(o.created_at).toLocaleDateString("en-GB")}</span>
                  </div>
                  <StatusBadge status={o.status} />
                </div>
              ))}
            </div>
          )}
        </div>

        <div className={panel}>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-base font-extrabold">Recent payment transactions</h2>
            <Link to="/admin" search={{ tab: "transactions" }} className="text-xs font-bold text-brand-blue">View ledger →</Link>
          </div>
          {d.recentTransactions.length === 0 ? (
            <p className="py-6 text-sm text-muted-foreground">No verified payment transactions recorded yet.</p>
          ) : (
            <div className="divide-y">
              {d.recentTransactions.map((tx) => (
                <div key={tx.id} className="flex items-center justify-between gap-2 py-2.5 text-sm">
                  <div className="min-w-0">
                    <b className="block truncate font-mono text-xs">{tx.tx_ref}</b>
                    <span className="text-xs text-muted-foreground">{tx.provider} · {new Date(tx.created_at).toLocaleString("en-GB")}</span>
                  </div>
                  <div className="text-right">
                    <b className="block text-xs">{formatUGX(tx.amount)}</b>
                    <span className="rounded-full bg-secondary px-2 py-0.5 text-[10px] font-bold">{tx.status}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
