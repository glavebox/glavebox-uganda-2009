import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export interface TrackingPoint {
  id: string;
  status: string;
  note: string;
  lat: number | null;
  lng: number | null;
  created_at: string;
}

export interface RiderInfo {
  name: string;
  phone: string | null;
  vehiclePlate: string | null;
  methodType: string | null;
}

export interface LiveLocation {
  lat: number;
  lng: number;
  updatedAt: string | null;
  source: "tracking_event" | "partner_ping";
}

export interface OrderTrackingDetails {
  orderNumber: string;
  etaText: string | null;
  assignmentStatus: string | null;
  trackingRef: string | null;
  methodType: string | null;
  assignedAt: string | null;
  deliveredAt: string | null;
  rider: RiderInfo | null;
  liveLocation: LiveLocation | null;
  trackingEvents: TrackingPoint[];
}

function toFiniteCoord(val: unknown): number | null {
  if (typeof val === "number" && Number.isFinite(val)) return val;
  if (typeof val === "string" && val.trim() !== "") {
    const n = Number(val);
    if (Number.isFinite(n)) return n;
  }
  return null;
}

function isValidLatLng(lat: number | null, lng: number | null): lat is number {
  return (
    lat !== null &&
    lng !== null &&
    Math.abs(lat) <= 90 &&
    Math.abs(lng) <= 180 &&
    !(lat === 0 && lng === 0)
  );
}

export const getOrderTrackingDetails = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({ orderNumber: z.string().min(3).max(60) }))
  .handler(async ({ context, data }): Promise<OrderTrackingDetails | null> => {
    const { data: order, error: orderErr } = await context.supabase
      .from("orders")
      .select("id,order_number,user_id,status,zone_id,delivery_person")
      .eq("order_number", data.orderNumber)
      .maybeSingle();

    if (orderErr || !order) return null;

    if (order.user_id !== context.userId) {
      const { data: roles } = await context.supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", context.userId);
      const allowed = (roles ?? []).some((r) =>
        ["super_admin", "admin", "order_manager", "delivery_manager", "support_manager", "manager", "staff"].includes(
          String(r.role),
        ),
      );
      if (!allowed) return null;
    }

    let etaText: string | null = null;
    if (order.zone_id) {
      try {
        const { data: zone } = await context.supabase
          .from("delivery_zones")
          .select("eta_text")
          .eq("id", order.zone_id)
          .maybeSingle();
        if (zone && typeof zone.eta_text === "string" && zone.eta_text.trim()) {
          etaText = zone.eta_text.trim();
        }
      } catch {
        etaText = null;
      }
    }

    let assignment: {
      id: string;
      partner_id: string | null;
      method_type: string | null;
      tracking_ref: string | null;
      status: string | null;
      assigned_at: string | null;
      delivered_at: string | null;
    } | null = null;

    try {
      const { data: aData, error: aErr } = await context.supabase
        .from("delivery_assignments" as never)
        .select("id,partner_id,method_type,tracking_ref,status,assigned_at,delivered_at")
        .eq("order_id", order.id)
        .order("assigned_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (!aErr && aData) {
        const row = aData as Record<string, unknown>;
        assignment = {
          id: String(row["id"] ?? ""),
          partner_id: row["partner_id"] ? String(row["partner_id"]) : null,
          method_type: row["method_type"] ? String(row["method_type"]) : null,
          tracking_ref: row["tracking_ref"] ? String(row["tracking_ref"]) : null,
          status: row["status"] ? String(row["status"]) : null,
          assigned_at: row["assigned_at"] ? String(row["assigned_at"]) : null,
          delivered_at: row["delivered_at"] ? String(row["delivered_at"]) : null,
        };
      }
    } catch {
      assignment = null;
    }

    const trackingEvents: TrackingPoint[] = [];
    if (assignment?.id) {
      try {
        const { data: evData, error: evErr } = await context.supabase
          .from("delivery_tracking_events" as never)
          .select("id,status,note,lat,lng,created_at")
          .eq("assignment_id", assignment.id)
          .order("created_at", { ascending: true });

        if (!evErr && Array.isArray(evData)) {
          for (const raw of evData as Array<Record<string, unknown>>) {
            const lat = toFiniteCoord(raw["lat"]);
            const lng = toFiniteCoord(raw["lng"]);
            trackingEvents.push({
              id: String(raw["id"] ?? ""),
              status: String(raw["status"] ?? ""),
              note: String(raw["note"] ?? ""),
              lat: isValidLatLng(lat, lng) ? lat : null,
              lng: isValidLatLng(lat, lng) ? lng : null,
              created_at: String(raw["created_at"] ?? ""),
            });
          }
        }
      } catch {
        // extended table unavailable; return empty timeline
      }
    }

    let partnerRider: RiderInfo | null = null;
    let partnerLive: LiveLocation | null = null;

    if (assignment?.partner_id) {
      try {
        const { resolveServerSupabaseAdminConfig } = await import("@/integrations/supabase/env");
        const adminCfg = resolveServerSupabaseAdminConfig();
        if (adminCfg.url && adminCfg.serviceRoleKey) {
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const { data: partnerData, error: pErr } = await supabaseAdmin
            .from("delivery_partners" as never)
            .select("name,phone,vehicle_plate,method_type,current_lat,current_lng,last_ping_at")
            .eq("id", assignment.partner_id)
            .maybeSingle();

          if (!pErr && partnerData) {
            const p = partnerData as Record<string, unknown>;
            const pName = typeof p["name"] === "string" ? p["name"].trim() : "";
            if (pName) {
              partnerRider = {
                name: pName,
                phone: typeof p["phone"] === "string" && p["phone"].trim() ? p["phone"].trim() : null,
                vehiclePlate: typeof p["vehicle_plate"] === "string" && p["vehicle_plate"].trim() ? p["vehicle_plate"].trim() : null,
                methodType: typeof p["method_type"] === "string" && p["method_type"].trim() ? p["method_type"].trim() : assignment.method_type,
              };
            }
            const lat = toFiniteCoord(p["current_lat"]);
            const lng = toFiniteCoord(p["current_lng"]);
            if (isValidLatLng(lat, lng) && lng !== null) {
              partnerLive = {
                lat,
                lng,
                updatedAt: p["last_ping_at"] ? String(p["last_ping_at"]) : null,
                source: "partner_ping",
              };
            }
          }
        }
      } catch {
        // gracefully fall back to order.delivery_person below
      }
    }

    const fallbackName = typeof order.delivery_person === "string" ? order.delivery_person.trim() : "";
    const rider: RiderInfo | null =
      partnerRider ??
      (fallbackName
        ? {
            name: fallbackName,
            phone: null,
            vehiclePlate: null,
            methodType: assignment?.method_type ?? null,
          }
        : null);

    // Prefer latest real tracking event coordinate, or verified partner ping; never fabricate GPS
    let eventLive: LiveLocation | null = null;
    for (let i = trackingEvents.length - 1; i >= 0; i -= 1) {
      const ev = trackingEvents[i];
      if (ev && isValidLatLng(ev.lat, ev.lng) && ev.lng !== null) {
        eventLive = {
          lat: ev.lat,
          lng: ev.lng,
          updatedAt: ev.created_at || null,
          source: "tracking_event",
        };
        break;
      }
    }

    const liveLocation = eventLive ?? partnerLive ?? null;

    return {
      orderNumber: order.order_number,
      etaText,
      assignmentStatus: assignment?.status ?? null,
      trackingRef: assignment?.tracking_ref ?? null,
      methodType: assignment?.method_type ?? null,
      assignedAt: assignment?.assigned_at ?? null,
      deliveredAt: assignment?.delivered_at ?? null,
      rider,
      liveLocation,
      trackingEvents,
    };
  });
