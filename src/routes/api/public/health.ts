import { createFileRoute } from "@tanstack/react-router";
import {
  resolvePublicSupabaseConfig,
  resolveServerSupabaseAdminConfig,
} from "@/integrations/supabase/env";

export const Route = createFileRoute("/api/public/health")({
  server: {
    handlers: {
      GET: async () => {
        const pub = resolvePublicSupabaseConfig();
        const admin = resolveServerSupabaseAdminConfig();
        const supabaseConfigured = Boolean(pub.url && pub.anonKey);
        const serviceRoleConfigured = Boolean(admin.url && admin.serviceRoleKey);

        let supabaseReachable = false;
        let authHealthStatus: number | null = null;
        let dbQueryOk = false;
        let categoriesCount: number | null = null;

        if (pub.url && pub.anonKey) {
          try {
            const res = await fetch(`${pub.url}/auth/v1/health`, {
              headers: { apikey: pub.anonKey },
              signal: AbortSignal.timeout(4000),
            });
            authHealthStatus = res.status;
            supabaseReachable = res.ok;
          } catch {
            supabaseReachable = false;
          }
          try {
            const { supabase } = await import("@/integrations/supabase/client");
            const { count, error } = await supabase
              .from("categories")
              .select("id", { count: "exact", head: true });
            if (!error) {
              dbQueryOk = true;
              categoriesCount = count ?? 0;
            }
          } catch {
            dbQueryOk = false;
          }
        }

        return Response.json({
          ok: true,
          mode: supabaseConfigured ? "supabase_direct" : "mock_fallback",
          projectId: pub.projectId,
          supabaseUrl: pub.url ?? `https://${pub.projectId}.supabase.co`,
          supabaseConfigured,
          supabaseReachable,
          authHealthStatus,
          dbQueryOk,
          categoriesCount,
          serviceRoleConfigured,
          flutterwaveConfigured: Boolean(
            process.env["FLUTTERWAVE_SECRET_KEY"] && process.env["FLUTTERWAVE_WEBHOOK_HASH"],
          ),
        });
      },
    },
  },
});
