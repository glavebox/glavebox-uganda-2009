import nodemailer from "nodemailer";

export type EmailTemplateKey =
  | "welcome_verification"
  | "password_changed"
  | "order_placed"
  | "order_confirmed"
  | "payment_verified"
  | "payment_failed"
  | "order_processing"
  | "order_dispatched"
  | "order_out_for_delivery"
  | "order_delivered"
  | "order_cancelled"
  | "refund_processed"
  | "supplier_application_received"
  | "supplier_approved"
  | "supplier_rejected"
  | "supplier_new_order"
  | "admin_alert";

export interface EmailConfigStatus {
  configured: boolean;
  provider: "smtp" | "resend" | "none";
  fromAddress: string;
  missingVars: string[];
  intendedAddresses: string[];
}

export function getEmailConfigStatus(): EmailConfigStatus {
  const smtpHost = process.env["SMTP_HOST"]?.trim();
  const smtpUser = process.env["SMTP_USER"]?.trim();
  const smtpPass = process.env["SMTP_PASS"]?.trim();
  const resendKey = process.env["RESEND_API_KEY"]?.trim();
  const fromAddress = process.env["SMTP_FROM"]?.trim() || "Glavebox <notifications@glavebox.com>";

  const intendedAddresses = [
    "support@glavebox.com",
    "orders@glavebox.com",
    "admin@glavebox.com",
    "suppliers@glavebox.com",
    "notifications@glavebox.com",
  ];

  if (smtpHost && smtpUser && smtpPass) {
    return { configured: true, provider: "smtp", fromAddress, missingVars: [], intendedAddresses };
  }
  if (resendKey) {
    return { configured: true, provider: "resend", fromAddress, missingVars: [], intendedAddresses };
  }

  const missingVars: string[] = [];
  if (!smtpHost) missingVars.push("SMTP_HOST");
  if (!smtpUser) missingVars.push("SMTP_USER");
  if (!smtpPass) missingVars.push("SMTP_PASS");
  if (!process.env["SMTP_FROM"]) missingVars.push("SMTP_FROM");
  missingVars.push("or RESEND_API_KEY");

  return { configured: false, provider: "none", fromAddress, missingVars, intendedAddresses };
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function appUrl(): string {
  return (process.env["APP_URL"] || "http://localhost:3000").replace(/\/+$/, "");
}

export function renderGlaveboxEmail(
  templateKey: EmailTemplateKey,
  data: Record<string, string | number | undefined>,
): { subject: string; html: string; text: string } {
  const base = appUrl();
  const orderNumber = String(data["orderNumber"] ?? "");
  const customerName = String(data["customerName"] ?? "Customer");
  const total = String(data["total"] ?? "");
  const businessName = String(data["businessName"] ?? "Partner");
  const note = String(data["note"] ?? "");

  const templates: Record<EmailTemplateKey, { subject: string; heading: string; body: string; ctaLabel: string; ctaUrl: string }> = {
    welcome_verification: {
      subject: "Welcome to Glavebox — Shop · Discover · Grow",
      heading: `Welcome to Glavebox, ${customerName}`,
      body: "Your Glavebox account is ready. Browse verified products across fashion, electronics, home essentials and more, delivered across Greater Kampala.",
      ctaLabel: "Start shopping",
      ctaUrl: `${base}/shop`,
    },
    password_changed: {
      subject: "Your Glavebox password was changed",
      heading: "Password updated",
      body: "This is a confirmation that your Glavebox account password was recently updated. If you did not request this change, reset your password immediately.",
      ctaLabel: "Review account",
      ctaUrl: `${base}/account`,
    },
    order_placed: {
      subject: `Order ${orderNumber} received — Glavebox`,
      heading: `We've received order ${orderNumber}`,
      body: `Thank you, ${customerName}. Estimated total: ${total}. No payment is taken until our team confirms product availability and final pricing with our suppliers.`,
      ctaLabel: "Track your order",
      ctaUrl: `${base}/orders/${encodeURIComponent(orderNumber)}`,
    },
    order_confirmed: {
      subject: `Order ${orderNumber} confirmed — ready for payment`,
      heading: `Order ${orderNumber} is confirmed`,
      body: `Availability and pricing (${total}) have been verified for your order. ${note || "Open your order page to complete payment securely."}`,
      ctaLabel: "Pay & view order",
      ctaUrl: `${base}/orders/${encodeURIComponent(orderNumber)}`,
    },
    payment_verified: {
      subject: `Payment verified for order ${orderNumber}`,
      heading: "Payment received",
      body: `Your payment of ${total} for order ${orderNumber} has been verified. We are now sourcing and preparing your items.`,
      ctaLabel: "View order progress",
      ctaUrl: `${base}/orders/${encodeURIComponent(orderNumber)}`,
    },
    payment_failed: {
      subject: `Payment update for order ${orderNumber}`,
      heading: "Payment could not be completed",
      body: `Your recent payment attempt for order ${orderNumber} (${total}) did not succeed. You can retry safely from your order page.`,
      ctaLabel: "Retry payment",
      ctaUrl: `${base}/orders/${encodeURIComponent(orderNumber)}`,
    },
    order_processing: {
      subject: `Order ${orderNumber} is being processed`,
      heading: "Preparing your order",
      body: `Order ${orderNumber} is currently being sourced and packed by our Kampala operations team. ${note}`,
      ctaLabel: "Track order",
      ctaUrl: `${base}/orders/${encodeURIComponent(orderNumber)}`,
    },
    order_dispatched: {
      subject: `Order ${orderNumber} is ready for dispatch`,
      heading: "Ready for dispatch",
      body: `Your order ${orderNumber} is packed and scheduled for rider pickup. ${note}`,
      ctaLabel: "Track order",
      ctaUrl: `${base}/orders/${encodeURIComponent(orderNumber)}`,
    },
    order_out_for_delivery: {
      subject: `Order ${orderNumber} is out for delivery`,
      heading: "Your rider is on the way",
      body: `Order ${orderNumber} is out for delivery to your Kampala address. ${note}`,
      ctaLabel: "View live updates",
      ctaUrl: `${base}/orders/${encodeURIComponent(orderNumber)}`,
    },
    order_delivered: {
      subject: `Order ${orderNumber} delivered — thank you!`,
      heading: "Order delivered",
      body: `Order ${orderNumber} has been marked delivered. Thank you for shopping with Glavebox.`,
      ctaLabel: "View order",
      ctaUrl: `${base}/orders/${encodeURIComponent(orderNumber)}`,
    },
    order_cancelled: {
      subject: `Order ${orderNumber} cancelled`,
      heading: "Order cancelled",
      body: `Order ${orderNumber} has been cancelled. ${note || "Contact support@glavebox.com if you have any questions."}`,
      ctaLabel: "Visit Glavebox",
      ctaUrl: `${base}/shop`,
    },
    refund_processed: {
      subject: `Refund processed for order ${orderNumber}`,
      heading: "Refund processed",
      body: `A refund of ${total} for order ${orderNumber} has been approved and processed. ${note}`,
      ctaLabel: "View order",
      ctaUrl: `${base}/orders/${encodeURIComponent(orderNumber)}`,
    },
    supplier_application_received: {
      subject: `Supplier application received — ${businessName}`,
      heading: "We received your supplier application",
      body: `Thank you for applying to partner with Glavebox for ${businessName}. Our supplier team will review your details and get back to you.`,
      ctaLabel: "View application status",
      ctaUrl: `${base}/sellers`,
    },
    supplier_approved: {
      subject: `Approved: ${businessName} on Glavebox`,
      heading: "Your supplier account is approved",
      body: `${businessName} has been approved to sell on Glavebox. Sign in to open your Seller Dashboard and submit listings.`,
      ctaLabel: "Open Seller Dashboard",
      ctaUrl: `${base}/seller`,
    },
    supplier_rejected: {
      subject: `Update on your Glavebox supplier application`,
      heading: "Application update",
      body: `Your application for ${businessName} was not approved at this time. ${note}`,
      ctaLabel: "Reapply",
      ctaUrl: `${base}/sellers`,
    },
    supplier_new_order: {
      subject: `New supplier fulfilment request — ${orderNumber}`,
      heading: `New order assignment: ${orderNumber}`,
      body: `Please confirm stock and wholesale readiness for order ${orderNumber}. ${note}`,
      ctaLabel: "Open Seller Portal",
      ctaUrl: `${base}/seller`,
    },
    admin_alert: {
      subject: `[Glavebox Alert] ${String(data["title"] ?? "Store notification")}`,
      heading: String(data["title"] ?? "Store notification"),
      body: String(data["message"] ?? note ?? "A marketplace event requires review."),
      ctaLabel: "Open Admin Portal",
      ctaUrl: `${base}/admin`,
    },
  };

  const t = templates[templateKey];
  const html = `<!doctype html>
<html>
  <body style="margin:0;padding:24px;background:#f5f5f7;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#18181b;">
    <table width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;margin:0 auto;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #e4e4e7;">
      <tr>
        <td style="background:#18181b;padding:20px 28px;color:#ffffff;font-weight:800;font-size:20px;letter-spacing:-0.03em;">
          Glave<span style="color:#e11d48;">box</span>
          <span style="display:block;font-size:11px;font-weight:600;letter-spacing:0.2em;color:#a1a1aa;margin-top:4px;">SHOP · DISCOVER · GROW</span>
        </td>
      </tr>
      <tr>
        <td style="padding:28px;">
          <h1 style="margin:0 0 12px;font-size:20px;line-height:1.3;color:#18181b;">${escapeHtml(t.heading)}</h1>
          <p style="margin:0 0 24px;font-size:14px;line-height:1.6;color:#52525b;">${escapeHtml(t.body)}</p>
          <a href="${escapeHtml(t.ctaUrl)}" style="display:inline-block;background:#e11d48;color:#ffffff;text-decoration:none;font-weight:700;font-size:14px;padding:12px 22px;border-radius:999px;">${escapeHtml(t.ctaLabel)}</a>
        </td>
      </tr>
      <tr>
        <td style="padding:16px 28px;background:#fafafa;border-top:1px solid #f4f4f5;font-size:12px;color:#71717a;">
          Glavebox Uganda · Greater Kampala Marketplace · <a href="${escapeHtml(base)}" style="color:#71717a;">glavebox.com</a>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  const text = `${t.heading}\n\n${t.body}\n\n${t.ctaLabel}: ${t.ctaUrl}\n\nGlavebox Uganda`;
  return { subject: t.subject, html, text };
}

export async function sendGlaveboxEmail(params: {
  templateKey: EmailTemplateKey;
  to: string;
  data?: Record<string, string | number | undefined>;
  dedupKey?: string;
}): Promise<{ ok: boolean; status: "sent" | "failed" | "not_configured" | "deduped"; messageId?: string; error?: string }> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { templateKey, to, data = {}, dedupKey } = params;
  const rendered = renderGlaveboxEmail(templateKey, data);

  if (dedupKey) {
    const { data: existing } = await supabaseAdmin
      .from("email_logs" as never)
      .select("id,status")
      .eq("dedup_key", dedupKey)
      .maybeSingle();
    if (existing && (existing as { status?: string }).status === "sent") {
      return { ok: true, status: "deduped" };
    }
  }

  const cfg = getEmailConfigStatus();
  if (!cfg.configured) {
    const err = `Email provider not configured (missing: ${cfg.missingVars.join(", ")})`;
    await supabaseAdmin.from("email_logs" as never).insert({
      template_key: templateKey,
      recipient: to,
      subject: rendered.subject,
      dedup_key: dedupKey ?? null,
      status: "not_configured",
      provider: "none",
      error_message: err,
      attempts: 1,
      payload: data as Record<string, unknown>,
    } as never);
    return { ok: false, status: "not_configured", error: err };
  }

  try {
    let messageId = "";
    if (cfg.provider === "smtp") {
      const port = Number(process.env["SMTP_PORT"] || 587);
      const secure = process.env["SMTP_SECURE"] === "true" || port === 465;
      const transporter = nodemailer.createTransport({
        host: process.env["SMTP_HOST"],
        port,
        secure,
        auth: {
          user: process.env["SMTP_USER"],
          pass: process.env["SMTP_PASS"],
        },
      });
      const info = await transporter.sendMail({
        from: cfg.fromAddress,
        to,
        subject: rendered.subject,
        html: rendered.html,
        text: rendered.text,
      });
      messageId = info.messageId;
    } else if (cfg.provider === "resend") {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${process.env["RESEND_API_KEY"]}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: cfg.fromAddress,
          to: [to],
          subject: rendered.subject,
          html: rendered.html,
          text: rendered.text,
        }),
      });
      const json = (await res.json().catch(() => null)) as { id?: string; message?: string } | null;
      if (!res.ok) throw new Error(json?.message || `Resend returned ${res.status}`);
      messageId = json?.id ?? "";
    }

    await supabaseAdmin.from("email_logs" as never).insert({
      template_key: templateKey,
      recipient: to,
      subject: rendered.subject,
      dedup_key: dedupKey ?? null,
      status: "sent",
      provider: cfg.provider,
      provider_message_id: messageId,
      attempts: 1,
      sent_at: new Date().toISOString(),
      payload: data as Record<string, unknown>,
    } as never);
    return { ok: true, status: "sent", messageId };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Email send failed";
    await supabaseAdmin.from("email_logs" as never).insert({
      template_key: templateKey,
      recipient: to,
      subject: rendered.subject,
      dedup_key: dedupKey ?? null,
      status: "failed",
      provider: cfg.provider,
      error_message: message,
      attempts: 1,
      payload: data as Record<string, unknown>,
    } as never);
    return { ok: false, status: "failed", error: message };
  }
}
