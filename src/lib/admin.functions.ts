import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { EmailTemplateKey } from "./email.server";
import { formatUGX } from "./format";

const ADMIN_ROLES = [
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

async function requireStaff(supabaseAdmin: Awaited<typeof import("@/integrations/supabase/client.server")>["supabaseAdmin"], userId: string) {
  const { data } = await supabaseAdmin.from("user_roles").select("role").eq("user_id", userId);
  const roles = (data ?? []).map((r) => String(r.role));
  if (!roles.some((r) => ADMIN_ROLES.includes(r))) {
    throw new Error("Forbidden: administrator permission required");
  }
  return roles;
}

export interface EmailLogEntry {
  id: string;
  template_key: string;
  recipient: string;
  subject: string;
  status: string;
  provider: string;
  error_message: string;
  created_at: string;
}

export const getSystemDiagnostics = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const roles = await requireStaff(supabaseAdmin, context.userId);
    const { getEmailConfigStatus } = await import("./email.server");
    const email = getEmailConfigStatus();
    const { resolvePublicSupabaseConfig, resolveServerSupabaseAdminConfig } = await import(
      "@/integrations/supabase/env"
    );
    const pubCfg = resolvePublicSupabaseConfig();
    const adminCfg = resolveServerSupabaseAdminConfig();
    const supabaseConfigured = Boolean(pubCfg.url && pubCfg.anonKey);
    const serviceRoleConfigured = Boolean(adminCfg.url && adminCfg.serviceRoleKey);
    const flutterwaveConfigured = Boolean(process.env["FLUTTERWAVE_SECRET_KEY"] && process.env["FLUTTERWAVE_WEBHOOK_HASH"]);

    let supabaseReachable = false;
    if (supabaseConfigured && pubCfg.url && pubCfg.anonKey) {
      try {
        const res = await fetch(`${pubCfg.url}/auth/v1/health`, {
          headers: { apikey: pubCfg.anonKey },
          signal: AbortSignal.timeout(3500),
        });
        supabaseReachable = res.ok;
      } catch {
        supabaseReachable = false;
      }
    }

    const { data: logs } = await supabaseAdmin
      .from("email_logs" as never)
      .select("id,template_key,recipient,subject,status,provider,error_message,created_at")
      .order("created_at", { ascending: false })
      .limit(100);

    const emailLogs: EmailLogEntry[] = ((logs ?? []) as Array<Record<string, unknown>>).map((r) => ({
      id: String(r["id"] ?? ""),
      template_key: String(r["template_key"] ?? ""),
      recipient: String(r["recipient"] ?? ""),
      subject: String(r["subject"] ?? ""),
      status: String(r["status"] ?? ""),
      provider: String(r["provider"] ?? ""),
      error_message: String(r["error_message"] ?? ""),
      created_at: String(r["created_at"] ?? ""),
    }));

    return {
      roles,
      supabaseProjectId: pubCfg.projectId,
      supabaseUrl: pubCfg.url ?? `https://${pubCfg.projectId}.supabase.co`,
      supabaseConfigured,
      supabaseReachable,
      serviceRoleConfigured,
      flutterwaveConfigured,
      email,
      emailLogs,
    };
  });

export const sendAdminEmailAction = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z.object({
      templateKey: z.string(),
      to: z.string().email(),
      title: z.string().optional(),
      message: z.string().optional(),
    }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await requireStaff(supabaseAdmin, context.userId);
    const { sendGlaveboxEmail } = await import("./email.server");
    return await sendGlaveboxEmail({
      templateKey: data.templateKey as EmailTemplateKey,
      to: data.to,
      data: { title: data.title, message: data.message },
    });
  });

export const notifyOrderEvent = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z.object({
      orderNumber: z.string().min(3).max(40),
      event: z.enum([
        "order_placed",
        "order_confirmed",
        "order_processing",
        "order_dispatched",
        "order_out_for_delivery",
        "order_delivered",
        "order_cancelled",
        "refund_processed",
      ]),
      note: z.string().optional(),
    }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: order } = await supabaseAdmin
      .from("orders")
      .select("id,order_number,total,recipient,user_id")
      .eq("order_number", data.orderNumber)
      .maybeSingle();
    if (!order) return { ok: false, status: "not_found" as const };
    if (order.user_id !== context.userId) {
      await requireStaff(supabaseAdmin, context.userId);
    }
    const { data: prof } = await supabaseAdmin.from("profiles").select("email").eq("id", order.user_id).maybeSingle();
    if (!prof?.email) return { ok: false, status: "no_email" as const };
    const { sendGlaveboxEmail } = await import("./email.server");
    const res = await sendGlaveboxEmail({
      templateKey: data.event,
      to: prof.email,
      dedupKey: `${data.event}-${order.order_number}`,
      data: {
        orderNumber: order.order_number,
        customerName: order.recipient,
        total: formatUGX(order.total),
        note: data.note,
      },
    });
    if (data.event === "order_placed") {
      await supabaseAdmin.from("admin_notifications" as never).insert({
        category: "orders",
        title: `New order ${order.order_number}`,
        body: `${order.recipient} placed an order for ${formatUGX(order.total)}.`,
        severity: "info",
      } as never);
    }
    return res;
  });

export const notifyWelcomeOrPasswordEmail = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z.object({
      type: z.enum(["welcome_verification", "password_changed"]),
      name: z.string().optional(),
    }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const email = (context.claims as { email?: string }).email;
    if (!email) return { ok: false, status: "no_email" as const };
    const { sendGlaveboxEmail } = await import("./email.server");
    return await sendGlaveboxEmail({
      templateKey: data.type,
      to: email,
      ...(data.type === "welcome_verification" ? { dedupKey: `welcome-${context.userId}` } : {}),
      data: { customerName: data.name || "Customer" },
    });
  });

export const recordAdminAudit = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z.object({
      action: z.string().min(1).max(80),
      entity: z.string().min(1).max(80),
      entityId: z.string().max(120).optional(),
      summary: z.string().max(400).optional(),
    }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await supabaseAdmin.from("admin_audit_logs").insert({
      actor_id: context.userId,
      action: data.action,
      entity: data.entity,
      entity_id: data.entityId ?? "",
      summary: data.summary ?? "",
    });
    return { ok: true };
  });

export const claimFirstSuperAdmin = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ passcode: z.string().optional() }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const expected = process.env["ADMIN_BOOTSTRAP_PASSCODE"]?.trim();
    if (expected && data.passcode !== expected) {
      await supabaseAdmin.from("admin_audit_logs").insert({
        actor_id: context.userId,
        action: "denied_bootstrap",
        entity: "user_roles",
        entity_id: context.userId,
        summary: "Invalid bootstrap passcode",
      });
      return { ok: false, error: "Invalid administrator setup passcode" };
    }
    const { data: existingAdmins } = await supabaseAdmin
      .from("user_roles")
      .select("id")
      .in("role", ["super_admin", "admin"] as never);
    if ((existingAdmins ?? []).length > 0) {
      return { ok: false, error: "An administrator already exists" };
    }
    const { error } = await supabaseAdmin.from("user_roles").insert({
      user_id: context.userId,
      role: "admin",
    });
    if (error) return { ok: false, error: error.message };
    await supabaseAdmin.from("admin_audit_logs").insert({
      actor_id: context.userId,
      action: "bootstrap_admin",
      entity: "user_roles",
      entity_id: context.userId,
      summary: "Initial administrator claimed",
    });
    return { ok: true };
  });
