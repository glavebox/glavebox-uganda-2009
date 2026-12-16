import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { toast } from "sonner";
import { AlertTriangle, CheckCircle2, Download, Mail, Send, Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth, type Role } from "@/hooks/use-auth";
import { formatUGX } from "@/lib/format";
import { btnGhost, btnPrimary, inputCls, panel } from "@/components/site/Empty";
import { getSystemDiagnostics, recordAdminAudit, sendAdminEmailAction } from "@/lib/admin.functions";

const Skel = () => <div className="h-48 animate-pulse rounded-2xl bg-muted" />;

export function DiscountsAndPromotionsPanel() {
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ["admin-discounts"],
    queryFn: async () => (await supabase.from("discount_codes").select("*").order("created_at", { ascending: false })).data ?? [],
  });
  const refresh = () => qc.invalidateQueries({ queryKey: ["admin-discounts"] });

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
      <div className={`${panel} divide-y p-0 sm:p-0`}>
        {!q.data?.length && <p className="p-5 text-sm text-muted-foreground">No discount codes yet.</p>}
        {q.data?.map((d) => (
          <div key={d.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 p-4">
            <div className="min-w-0">
              <b className="font-mono">{d.code}</b>{" "}
              <span className="text-sm">{d.kind === "percent" ? `${d.value}% off` : `${formatUGX(d.value)} off`}</span>
              <div className="text-xs text-muted-foreground">
                Min order {formatUGX(d.min_order)} · used {d.uses}
                {d.max_uses ? `/${d.max_uses}` : ""}
                {d.expires_at ? ` · expires ${new Date(d.expires_at).toLocaleDateString("en-GB")}` : ""}
              </div>
            </div>
            <div className="flex items-center gap-3">
              <button
                onClick={async () => {
                  await supabase.from("discount_codes").update({ active: !d.active }).eq("id", d.id);
                  refresh();
                }}
                className={`rounded-full px-3 py-1 text-xs font-bold ${d.active ? "bg-success/10 text-success" : "bg-muted text-muted-foreground"}`}
              >
                {d.active ? "Active" : "Paused"}
              </button>
              <button
                aria-label={`Delete ${d.code}`}
                onClick={async () => {
                  await supabase.from("discount_codes").delete().eq("id", d.id);
                  refresh();
                }}
                className="text-muted-foreground hover:text-destructive"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          </div>
        ))}
      </div>

      <form
        className={`${panel} grid h-fit gap-3`}
        onSubmit={async (e) => {
          e.preventDefault();
          const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
          const { error } = await supabase.from("discount_codes").insert({
            code: (f["code"] ?? "").trim().toUpperCase(),
            kind: f["kind"] === "fixed" ? "fixed" : "percent",
            value: Number(f["value"]) || 0,
            min_order: Number(f["min_order"]) || 0,
            max_uses: f["max_uses"] ? Number(f["max_uses"]) : null,
            expires_at: f["expires_at"] ? new Date(f["expires_at"]).toISOString() : null,
          });
          if (error) return void toast.error(error.message);
          toast.success("Code created");
          e.currentTarget.reset();
          refresh();
        }}
      >
        <h2 className="font-extrabold">New discount code</h2>
        <input name="code" required pattern="[A-Za-z0-9_-]{3,30}" placeholder="CODE" className={`${inputCls} uppercase`} />
        <div className="grid grid-cols-2 gap-2">
          <select name="kind" aria-label="Discount type" className={inputCls}>
            <option value="percent">% off</option>
            <option value="fixed">UGX off</option>
          </select>
          <input name="value" type="number" min={1} required placeholder="Amount" className={inputCls} />
        </div>
        <input name="min_order" type="number" min={0} placeholder="Minimum order (UGX)" className={inputCls} />
        <input name="max_uses" type="number" min={1} placeholder="Max uses (optional)" className={inputCls} />
        <label className="grid gap-1 text-xs font-semibold">
          Expires (optional)
          <input name="expires_at" type="date" className={inputCls} />
        </label>
        <button className={btnPrimary}>Create code</button>
      </form>
    </div>
  );
}

export function MarketingBannersPanel() {
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ["admin-banners"],
    queryFn: async () => (await supabase.from("promotional_banners").select("*").order("sort_order")).data ?? [],
  });
  const refresh = () => qc.invalidateQueries({ queryKey: ["admin-banners"] });

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
      <div className={`${panel} divide-y p-0 sm:p-0`}>
        {!q.data?.length ? (
          <p className="p-5 text-sm text-muted-foreground">No promotional banners yet.</p>
        ) : (
          q.data.map((b) => (
            <div key={b.id} className="flex items-center justify-between gap-3 p-4">
              <div>
                <b>{b.title}</b>
                <p className="text-xs text-muted-foreground">{b.body}</p>
                <span className="text-[11px] text-brand-blue">{b.cta_label || "Shop"} → {b.cta_path}</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={async () => {
                    await supabase.from("promotional_banners").update({ active: !b.active }).eq("id", b.id);
                    refresh();
                  }}
                  className={`rounded-full px-3 py-1 text-xs font-bold ${b.active ? "bg-success/10 text-success" : "bg-muted text-muted-foreground"}`}
                >
                  {b.active ? "Live" : "Paused"}
                </button>
                <button
                  aria-label="Delete banner"
                  onClick={async () => {
                    await supabase.from("promotional_banners").delete().eq("id", b.id);
                    refresh();
                  }}
                  className="text-muted-foreground hover:text-destructive"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      <form
        className={`${panel} grid h-fit gap-3`}
        onSubmit={async (e) => {
          e.preventDefault();
          const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
          const { error } = await supabase.from("promotional_banners").insert({
            title: (f["title"] ?? "").trim(),
            body: (f["body"] ?? "").trim(),
            cta_label: (f["cta_label"] ?? "Shop now").trim(),
            cta_path: (f["cta_path"] ?? "/shop").trim(),
            active: true,
          });
          if (error) return void toast.error(error.message);
          toast.success("Banner created");
          e.currentTarget.reset();
          refresh();
        }}
      >
        <h2 className="font-extrabold">New promotional banner</h2>
        <input name="title" required placeholder="Headline" className={inputCls} />
        <textarea name="body" rows={2} placeholder="Supporting copy" className={inputCls} />
        <input name="cta_label" placeholder="Button label (e.g. See deals)" className={inputCls} />
        <input name="cta_path" defaultValue="/deals" placeholder="/deals" className={inputCls} />
        <button className={btnPrimary}>Publish banner</button>
      </form>
    </div>
  );
}

export function ReviewsPanel() {
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ["admin-reviews"],
    queryFn: async () =>
      ((await supabase.from("product_reviews" as never).select("*").order("created_at", { ascending: false })).data ?? []) as Array<{
        id: string;
        rating: number;
        title: string;
        body: string;
        status: string;
        created_at: string;
      }>,
  });

  if (q.isLoading) return <Skel />;
  if (!q.data?.length) return <p className={`${panel} text-sm text-muted-foreground`}>No customer reviews submitted yet.</p>;
  return (
    <div className="grid gap-3">
      {q.data.map((r) => (
        <div key={r.id} className={panel}>
          <div className="flex items-center justify-between gap-2">
            <b>{"★".repeat(r.rating)} {r.title || "Customer review"}</b>
            <select
              aria-label="Review status"
              value={r.status}
              onChange={async (e) => {
                await supabase.from("product_reviews" as never).update({ status: e.target.value } as never).eq("id", r.id);
                qc.invalidateQueries({ queryKey: ["admin-reviews"] });
                toast.success("Review moderated");
              }}
              className={`${inputCls} w-32 py-1 text-xs`}
            >
              <option value="published">Published</option>
              <option value="pending">Pending</option>
              <option value="hidden">Hidden</option>
            </select>
          </div>
          <p className="mt-2 text-sm text-muted-foreground">{r.body}</p>
        </div>
      ))}
    </div>
  );
}

export function SupportPanel() {
  const qc = useQueryClient();
  const msgsQ = useQuery({
    queryKey: ["admin-messages"],
    queryFn: async () => (await supabase.from("contact_messages").select("*").order("created_at", { ascending: false }).limit(200)).data ?? [],
  });
  const ticketsQ = useQuery({
    queryKey: ["admin-tickets"],
    queryFn: async () =>
      ((await supabase.from("support_tickets" as never).select("*").order("created_at", { ascending: false })).data ?? []) as Array<{
        id: string;
        ticket_number: string;
        subject: string;
        message: string;
        priority: string;
        status: string;
        created_at: string;
      }>,
  });

  if (msgsQ.isLoading) return <Skel />;
  return (
    <div className="grid gap-5">
      <div className={panel}>
        <h2 className="mb-3 text-base font-extrabold">Support Tickets</h2>
        {!ticketsQ.data?.length ? (
          <p className="text-sm text-muted-foreground">No open support tickets.</p>
        ) : (
          <div className="divide-y">
            {ticketsQ.data.map((t) => (
              <div key={t.id} className="flex items-center justify-between gap-3 py-3 text-sm">
                <div>
                  <b>{t.ticket_number} — {t.subject}</b>
                  <p className="text-xs text-muted-foreground">{t.message}</p>
                </div>
                <select
                  aria-label="Ticket status"
                  value={t.status}
                  onChange={async (e) => {
                    await supabase.from("support_tickets" as never).update({ status: e.target.value } as never).eq("id", t.id);
                    qc.invalidateQueries({ queryKey: ["admin-tickets"] });
                  }}
                  className={`${inputCls} w-32 py-1 text-xs`}
                >
                  <option value="open">Open</option>
                  <option value="in_progress">In progress</option>
                  <option value="resolved">Resolved</option>
                  <option value="closed">Closed</option>
                </select>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="grid gap-3">
        <h2 className="text-base font-extrabold">Contact Messages</h2>
        {!msgsQ.data?.length ? (
          <p className={`${panel} text-sm text-muted-foreground`}>No customer contact messages yet.</p>
        ) : (
          msgsQ.data.map((m) => (
            <div key={m.id} className={`${panel} ${m.handled ? "opacity-60" : ""}`}>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <b>{m.topic}</b> — {m.name} <a href={`mailto:${m.email}`} className="text-sm text-brand-blue">{m.email}</a>{" "}
                  {m.phone && <span className="text-sm text-muted-foreground">· {m.phone}</span>}
                  <div className="text-xs text-muted-foreground">{new Date(m.created_at).toLocaleString("en-GB")}</div>
                </div>
                <button
                  onClick={async () => {
                    await supabase.from("contact_messages").update({ handled: !m.handled }).eq("id", m.id);
                    qc.invalidateQueries({ queryKey: ["admin-messages"] });
                  }}
                  className={`${btnGhost} px-3 py-1.5 text-xs`}
                >
                  {m.handled ? "Mark unread" : "Mark handled"}
                </button>
              </div>
              <p className="mt-2 whitespace-pre-line text-sm">{m.message}</p>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

export function NotificationsPanel() {
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ["admin-notifications"],
    queryFn: async () =>
      ((await supabase.from("admin_notifications" as never).select("*").order("created_at", { ascending: false }).limit(100)).data ?? []) as Array<{
        id: string;
        category: string;
        title: string;
        body: string;
        severity: string;
        read: boolean;
        created_at: string;
      }>,
  });

  if (q.isLoading) return <Skel />;
  if (!q.data?.length) return <p className={`${panel} text-sm text-muted-foreground`}>No operational notifications yet.</p>;
  return (
    <div className={`${panel} divide-y p-0 sm:p-0`}>
      {q.data.map((n) => (
        <div key={n.id} className={`flex items-center justify-between gap-3 p-4 ${n.read ? "opacity-60" : ""}`}>
          <div>
            <b>{n.title}</b> <span className="ml-2 rounded-full bg-secondary px-2 py-0.5 text-[10px] font-bold">{n.category}</span>
            <p className="text-xs text-muted-foreground">{n.body}</p>
          </div>
          {!n.read && (
            <button
              onClick={async () => {
                await supabase.from("admin_notifications" as never).update({ read: true } as never).eq("id", n.id);
                qc.invalidateQueries({ queryKey: ["admin-notifications"] });
              }}
              className="text-xs font-bold text-brand-blue"
            >
              Mark read
            </button>
          )}
        </div>
      ))}
    </div>
  );
}

export function EmailManagementPanel() {
  const qc = useQueryClient();
  const diagFn = useServerFn(getSystemDiagnostics);
  const sendFn = useServerFn(sendAdminEmailAction);
  const [to, setTo] = useState("");
  const [templateKey, setTemplateKey] = useState("welcome_verification");
  const [busy, setBusy] = useState(false);

  const diag = useQuery({ queryKey: ["admin-system-diagnostics"], queryFn: () => diagFn() });
  const templates = useQuery({
    queryKey: ["admin-email-templates"],
    queryFn: async () =>
      ((await supabase.from("email_templates" as never).select("*").order("key")).data ?? []) as Array<{
        key: string;
        name: string;
        subject: string;
        description: string;
        enabled: boolean;
      }>,
  });

  const emailCfg = diag.data?.email;
  const logs = diag.data?.emailLogs ?? [];

  return (
    <div className="grid gap-5">
      <div className={panel}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-base font-extrabold">
              <Mail className="h-4 w-4 text-brand-red" /> Email Provider & SMTP Status
            </h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Sender identity: <b>{emailCfg?.fromAddress ?? "Glavebox <notifications@glavebox.com>"}</b>
            </p>
          </div>
          {emailCfg?.configured ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-success/10 px-3 py-1 text-xs font-bold text-success">
              <CheckCircle2 className="h-3.5 w-3.5" /> Connected ({emailCfg.provider.toUpperCase()})
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-warning/15 px-3 py-1 text-xs font-bold text-warning">
              <AlertTriangle className="h-3.5 w-3.5" /> Credentials required
            </span>
          )}
        </div>

        {!emailCfg?.configured && (
          <div className="mt-4 rounded-xl border border-warning/40 bg-warning/10 p-3 text-xs">
            <b>External configuration required before emails can deliver:</b> Set{" "}
            <span className="font-mono">{emailCfg?.missingVars.join(", ") || "SMTP_HOST, SMTP_USER, SMTP_PASS, SMTP_FROM"}</span> in your server environment, and configure the same verified SMTP domain in Supabase Auth Settings.
          </div>
        )}
      </div>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className={panel}>
          <h2 className="mb-3 text-base font-extrabold">Email Delivery Logs</h2>
          {!logs.length ? (
            <p className="text-sm text-muted-foreground">No transactional emails have been triggered yet.</p>
          ) : (
            <div className="divide-y text-xs">
              {logs.map((l) => (
                <div key={String(l["id"])} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="min-w-0">
                    <b className="block truncate">{String(l["subject"])}</b>
                    <span className="text-muted-foreground">
                      To: {String(l["recipient"])} · {String(l["template_key"])}
                    </span>
                    {Boolean(l["error_message"]) && <div className="text-destructive">{String(l["error_message"])}</div>}
                  </div>
                  <span className="shrink-0 rounded-full bg-secondary px-2 py-0.5 font-bold">{String(l["status"])}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        <form
          className={`${panel} grid h-fit gap-3`}
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            try {
              const res = await sendFn({ data: { templateKey, to } });
              if (res.ok) toast.success("Email dispatched");
              else toast.error(res.error ?? `Status: ${res.status}`);
              qc.invalidateQueries({ queryKey: ["admin-system-diagnostics"] });
            } catch (err) {
              toast.error(err instanceof Error ? err.message : "Failed to send");
            } finally {
              setBusy(false);
            }
          }}
        >
          <h2 className="font-extrabold">Send Test / Diagnostic Email</h2>
          <input type="email" required value={to} onChange={(e) => setTo(e.target.value)} placeholder="recipient@example.com" className={inputCls} />
          <select value={templateKey} onChange={(e) => setTemplateKey(e.target.value)} aria-label="Email template" className={inputCls}>
            {(templates.data ?? []).map((t) => (
              <option key={t.key} value={t.key}>
                {t.name}
              </option>
            ))}
          </select>
          <button disabled={busy} className={btnPrimary}>
            <Send className="h-4 w-4" /> {busy ? "Sending…" : "Send email"}
          </button>
        </form>
      </div>
    </div>
  );
}

export function ReportsPanel() {
  const [period, setPeriod] = useState<"daily" | "weekly" | "monthly" | "annual">("daily");
  const ordersQ = useQuery({
    queryKey: ["admin-reports-orders"],
    queryFn: async () => (await supabase.from("orders").select("id,order_number,total,status,payment_status,zone_name,created_at").order("created_at", { ascending: false }).limit(500)).data ?? [],
  });

  const orders = ordersQ.data ?? [];
  const bucketMap = new Map<string, { bucket: string; orders: number; revenue: number }>();
  for (const o of orders) {
    const d = new Date(o.created_at);
    const key =
      period === "daily"
        ? o.created_at.slice(0, 10)
        : period === "monthly"
          ? o.created_at.slice(0, 7)
          : period === "annual"
            ? o.created_at.slice(0, 4)
            : `${o.created_at.slice(0, 4)}-W${Math.ceil(d.getDate() / 7)}`;
    const cur = bucketMap.get(key) ?? { bucket: key, orders: 0, revenue: 0 };
    cur.orders += 1;
    if (o.payment_status === "paid" && o.status !== "cancelled") cur.revenue += o.total;
    bucketMap.set(key, cur);
  }
  const rows = Array.from(bucketMap.values());

  return (
    <div className={panel}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex gap-2">
          {(["daily", "weekly", "monthly", "annual"] as const).map((p) => (
            <button key={p} onClick={() => setPeriod(p)} className={`rounded-full px-3.5 py-1.5 text-xs font-bold capitalize ${period === p ? "bg-navy text-white" : "border bg-card"}`}>
              {p}
            </button>
          ))}
        </div>
        <button
          onClick={() => {
            const csv = [["Period", "Orders", "Paid Revenue (UGX)"], ...rows.map((r) => [r.bucket, r.orders, r.revenue])].map((r) => r.join(",")).join("\n");
            const blob = new Blob([csv], { type: "text/csv" });
            const a = document.createElement("a");
            a.href = URL.createObjectURL(blob);
            a.download = `glavebox-${period}-report.csv`;
            a.click();
          }}
          className={`${btnGhost} px-4 py-2 text-xs`}
        >
          <Download className="h-3.5 w-3.5" /> Export {period} CSV
        </button>
      </div>
      {!rows.length ? (
        <p className="text-sm text-muted-foreground">No order activity to report yet.</p>
      ) : (
        <div className="divide-y text-sm">
          {rows.map((r) => (
            <div key={r.bucket} className="flex items-center justify-between py-2.5">
              <b className="font-mono">{r.bucket}</b>
              <span>{r.orders} orders · <b>{formatUGX(r.revenue)}</b></span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

const ASSIGNABLE_ROLES: Role[] = [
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

export function TeamAndRolesPanel() {
  const qc = useQueryClient();
  const { user } = useAuth();
  const auditFn = useServerFn(recordAdminAudit);
  const roles = useQuery({
    queryKey: ["admin-roles"],
    queryFn: async () => (await supabase.from("user_roles").select("*").in("role", ASSIGNABLE_ROLES as never)).data ?? [],
  });
  const profiles = useQuery({
    queryKey: ["admin-profiles"],
    queryFn: async () => (await supabase.from("profiles").select("id,full_name,email,phone,created_at").order("created_at", { ascending: false }).limit(500)).data ?? [],
  });
  const perms = useQuery({
    queryKey: ["admin-role-permissions"],
    queryFn: async () => ((await supabase.from("role_permissions" as never).select("*")).data ?? []) as Array<{ id: string; role: string; permission: string; description: string }>,
  });
  const [search, setSearch] = useState("");
  const [selectedRole, setSelectedRole] = useState<Role>("order_manager");
  const byId = Object.fromEntries((profiles.data ?? []).map((p) => [p.id, p]));
  const refresh = () => qc.invalidateQueries({ queryKey: ["admin-roles"] });

  const add = async (user_id: string, role: Role) => {
    const { error } = await supabase.from("user_roles").insert({ user_id, role: role as never });
    if (error) return void toast.error(error.code === "23505" ? "They already have that role" : error.message);
    await auditFn({ data: { action: "role_grant", entity: "user_roles", entityId: user_id, summary: `Granted ${role}` } }).catch(() => {});
    toast.success("Role granted");
    refresh();
  };

  const matches = search.trim()
    ? (profiles.data ?? []).filter((p) => `${p.email} ${p.full_name} ${p.phone}`.toLowerCase().includes(search.toLowerCase())).slice(0, 8)
    : [];

  return (
    <div className="grid gap-5">
      <div className="grid gap-4 lg:grid-cols-2">
        <div className={panel}>
          <h2 className="mb-3 font-extrabold">Authorized Admin Users</h2>
          <ul className="divide-y">
            {roles.data?.map((r) => (
              <li key={r.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                <div className="min-w-0">
                  <b className="block truncate">{byId[r.user_id]?.full_name || byId[r.user_id]?.email || r.user_id}</b>
                  <span className="text-xs text-muted-foreground">{r.role}</span>
                </div>
                {r.user_id !== user?.id && (
                  <button
                    onClick={async () => {
                      await supabase.from("user_roles").delete().eq("id", r.id);
                      await auditFn({ data: { action: "role_revoke", entity: "user_roles", entityId: r.user_id, summary: `Revoked ${r.role}` } }).catch(() => {});
                      refresh();
                      toast("Role removed");
                    }}
                    className="text-xs font-bold text-destructive"
                  >
                    Remove
                  </button>
                )}
              </li>
            ))}
          </ul>
        </div>

        <div className={panel}>
          <h2 className="mb-1 font-extrabold">Assign Admin Role</h2>
          <p className="mb-3 text-xs text-muted-foreground">Search registered accounts and grant an authorized operations role.</p>
          <div className="grid gap-2 sm:grid-cols-2">
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by email or name" className={inputCls} />
            <select aria-label="Role to assign" value={selectedRole} onChange={(e) => setSelectedRole(e.target.value as Role)} className={inputCls}>
              {ASSIGNABLE_ROLES.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>
          <ul className="mt-3 divide-y">
            {matches.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
                <span className="min-w-0 truncate">{p.full_name || "—"} · {p.email}</span>
                <button onClick={() => add(p.id, selectedRole)} className="rounded-full border px-3 py-1 text-xs font-bold hover:bg-secondary">
                  + Grant {selectedRole}
                </button>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className={panel}>
        <h2 className="mb-3 font-extrabold">Role Permissions Matrix</h2>
        <div className="divide-y text-xs">
          {perms.data?.map((p) => (
            <div key={p.id} className="flex flex-wrap justify-between gap-2 py-2">
              <b className="font-mono">{p.role}</b>
              <span className="text-muted-foreground">{p.description} ({p.permission})</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function ActivityLogsPanel() {
  const q = useQuery({
    queryKey: ["admin-audit-logs"],
    queryFn: async () => (await supabase.from("admin_audit_logs").select("*").order("created_at", { ascending: false }).limit(200)).data ?? [],
  });
  if (q.isLoading) return <Skel />;
  if (!q.data?.length) return <p className={`${panel} text-sm text-muted-foreground`}>No admin activity recorded yet.</p>;
  return (
    <div className={`${panel} divide-y p-0 sm:p-0`}>
      {q.data.map((a) => (
        <div key={a.id} className="flex flex-wrap items-center justify-between gap-2 p-4 text-xs">
          <div>
            <b className="uppercase text-brand-red">{a.action}</b> · <span className="font-mono">{a.entity}</span>
            {a.summary && <div className="mt-0.5 text-sm text-foreground">{a.summary}</div>}
          </div>
          <span className="text-muted-foreground">{new Date(a.created_at).toLocaleString("en-GB")}</span>
        </div>
      ))}
    </div>
  );
}

export function WebsiteSettingsPanel() {
  const qc = useQueryClient();
  const auditFn = useServerFn(recordAdminAudit);
  const q = useQuery({
    queryKey: ["admin-storefront-settings"],
    queryFn: async () => (await supabase.from("storefront_settings").select("*").maybeSingle()).data,
  });

  if (q.isLoading) return <Skel />;
  const s = q.data;
  const toggle = async (field: "cash_on_delivery_enabled" | "mobile_money_enabled" | "airtel_money_enabled" | "card_enabled" | "cancellation_enabled", val: boolean) => {
    await supabase.from("storefront_settings").update({ [field]: val } as never).eq("id", true);
    await auditFn({ data: { action: "settings_update", entity: "storefront_settings", summary: `${field} -> ${val}` } }).catch(() => {});
    qc.invalidateQueries({ queryKey: ["admin-storefront-settings"] });
    toast.success("Website setting updated");
  };

  return (
    <div className={panel}>
      <h2 className="mb-4 text-base font-extrabold">Checkout & Storefront Controls</h2>
      <div className="grid gap-3 sm:grid-cols-2">
        {[
          { k: "mobile_money_enabled" as const, label: "MTN Mobile Money" },
          { k: "airtel_money_enabled" as const, label: "Airtel Money" },
          { k: "card_enabled" as const, label: "Bank Card (Flutterwave)" },
          { k: "cash_on_delivery_enabled" as const, label: "Cash on Delivery" },
          { k: "cancellation_enabled" as const, label: "Allow customer order cancellation before fulfilment" },
        ].map((item) => {
          const on = Boolean(s?.[item.k]);
          return (
            <label key={item.k} className="flex items-center justify-between rounded-xl border p-3 text-sm font-semibold">
              <span>{item.label}</span>
              <input type="checkbox" checked={on} onChange={(e) => toggle(item.k, e.target.checked)} className="h-4 w-4 accent-[var(--brand-red)]" />
            </label>
          );
        })}
      </div>
    </div>
  );
}

export function AppSettingsPanel() {
  const [bannerEnabled, setBannerEnabled] = useState(() =>
    typeof window !== "undefined" ? localStorage.getItem("gb-install-disabled") !== "1" : true,
  );
  return (
    <div className={panel}>
      <h2 className="mb-2 text-base font-extrabold">Mobile App (PWA) Settings</h2>
      <p className="mb-4 text-xs text-muted-foreground">
        Configure standalone app identity (`/manifest.webmanifest`), service worker (`/sw.js`), and customer install prompt behavior.
      </p>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-xl border p-3 text-sm">
          <b>Manifest Identity</b>
          <div className="mt-1 text-xs text-muted-foreground">Name: Glavebox · Display: standalone · Theme: #ffffff</div>
        </div>
        <label className="flex items-center justify-between rounded-xl border p-3 text-sm font-semibold">
          <span>Show install prompt banner to mobile visitors</span>
          <input
            type="checkbox"
            checked={bannerEnabled}
            onChange={(e) => {
              const next = e.target.checked;
              setBannerEnabled(next);
              if (next) localStorage.removeItem("gb-install-disabled");
              else localStorage.setItem("gb-install-disabled", "1");
              toast.success("PWA install preference updated");
            }}
            className="h-4 w-4 accent-[var(--brand-red)]"
          />
        </label>
      </div>
    </div>
  );
}

export function SystemHealthPanel() {
  const diagFn = useServerFn(getSystemDiagnostics);
  const diag = useQuery({ queryKey: ["admin-system-diagnostics"], queryFn: () => diagFn() });
  if (diag.isLoading) return <Skel />;
  const d = diag.data;
  const checks = [
    {
      label: "Direct Supabase Connection",
      ok: Boolean(d?.supabaseConfigured && d?.supabaseReachable),
      detail: d?.supabaseConfigured
        ? d?.supabaseReachable
          ? `Connected to ${d.supabaseUrl}`
          : `Configured (${d.supabaseUrl}) but health check failed — verify API key`
        : `Linked project ${d?.supabaseProjectId ?? "vnilfwaluniytbqqakvd"} — add SUPABASE_ANON_KEY (or VITE_SUPABASE_ANON_KEY) to connect live`,
    },
    { label: "Supabase Service Role Key", ok: Boolean(d?.serviceRoleConfigured), detail: d?.serviceRoleConfigured ? "Configured (server-side only)" : "Missing SUPABASE_SERVICE_ROLE_KEY" },
    { label: "Flutterwave Payment Gateway", ok: Boolean(d?.flutterwaveConfigured), detail: d?.flutterwaveConfigured ? "Secret & webhook hash configured" : "Missing FLUTTERWAVE_SECRET_KEY / FLUTTERWAVE_WEBHOOK_HASH" },
    { label: "SMTP / Email Provider", ok: Boolean(d?.email.configured), detail: d?.email.configured ? `Active via ${d.email.provider}` : `Missing: ${d?.email.missingVars.join(", ")}` },
  ];

  return (
    <div className={panel}>
      <h2 className="mb-4 text-base font-extrabold">Database & Infrastructure Health</h2>
      <div className="grid gap-3 sm:grid-cols-2">
        {checks.map((c) => (
          <div key={c.label} className="rounded-xl border p-4">
            <div className="flex items-center justify-between gap-2">
              <b className="text-sm">{c.label}</b>
              <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${c.ok ? "bg-success/10 text-success" : "bg-warning/15 text-warning"}`}>
                {c.ok ? "Ready" : "Needs config"}
              </span>
            </div>
            <p className="mt-1.5 text-xs text-muted-foreground">{c.detail}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
