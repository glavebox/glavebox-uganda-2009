// Direct Supabase environment configuration helper for both browser and server (SSR / API / Server Functions).
// Supports standard Supabase variable names (SUPABASE_URL, SUPABASE_ANON_KEY, VITE_SUPABASE_ANON_KEY)
// as well as Lovable variable names (SUPABASE_PUBLISHABLE_KEY, VITE_SUPABASE_PUBLISHABLE_KEY)
// and resolves the linked project URL from supabase/config.toml (project_id = "vnilfwaluniytbqqakvd")
// whenever keys are provided without an explicit URL.

export const DEFAULT_SUPABASE_PROJECT_ID = "vnilfwaluniytbqqakvd";

export interface PublicSupabaseConfig {
  projectId: string;
  url: string | undefined;
  anonKey: string | undefined;
  source: "vite_env" | "runtime_window" | "server_env" | "unconfigured";
}

declare global {
  interface Window {
    __GLAVEBOX_PUBLIC_ENV__?: {
      projectId?: string;
      supabaseUrl?: string;
      supabaseAnonKey?: string;
    };
  }
}

function clean(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

function readServerEnv(name: string): string | undefined {
  if (typeof process === "undefined" || !process.env) return undefined;
  return clean(process.env[name]);
}

function readViteEnv(name: string): string | undefined {
  try {
    const metaEnv = (import.meta as { env?: Record<string, unknown> }).env;
    return clean(metaEnv?.[name]);
  } catch {
    return undefined;
  }
}

export function resolveSupabaseProjectId(): string {
  return (
    readViteEnv("VITE_SUPABASE_PROJECT_ID") ||
    (typeof window !== "undefined" ? clean(window.__GLAVEBOX_PUBLIC_ENV__?.projectId) : undefined) ||
    readServerEnv("SUPABASE_PROJECT_ID") ||
    readServerEnv("VITE_SUPABASE_PROJECT_ID") ||
    DEFAULT_SUPABASE_PROJECT_ID
  );
}

export function resolvePublicSupabaseConfig(): PublicSupabaseConfig {
  const projectId = resolveSupabaseProjectId();

  // 1. Browser build-time Vite env
  const viteUrl = readViteEnv("VITE_SUPABASE_URL");
  const viteKey = readViteEnv("VITE_SUPABASE_ANON_KEY") || readViteEnv("VITE_SUPABASE_PUBLISHABLE_KEY");
  if (viteKey) {
    return {
      projectId,
      url: (viteUrl ?? `https://${projectId}.supabase.co`).replace(/\/+$/, ""),
      anonKey: viteKey,
      source: "vite_env",
    };
  }

  // 2. Browser runtime env injected safely by RootShell SSR (public URL + anon key ONLY)
  if (typeof window !== "undefined" && window.__GLAVEBOX_PUBLIC_ENV__) {
    const winKey = clean(window.__GLAVEBOX_PUBLIC_ENV__.supabaseAnonKey);
    const winUrl = clean(window.__GLAVEBOX_PUBLIC_ENV__.supabaseUrl);
    if (winKey) {
      return {
        projectId,
        url: (winUrl ?? `https://${projectId}.supabase.co`).replace(/\/+$/, ""),
        anonKey: winKey,
        source: "runtime_window",
      };
    }
  }

  // 3. Server process.env (SSR, Server Functions, API routes)
  const serverKey =
    readServerEnv("SUPABASE_ANON_KEY") ||
    readServerEnv("SUPABASE_PUBLISHABLE_KEY") ||
    readServerEnv("VITE_SUPABASE_ANON_KEY") ||
    readServerEnv("VITE_SUPABASE_PUBLISHABLE_KEY");

  if (serverKey) {
    const serverUrl =
      readServerEnv("SUPABASE_URL") ||
      readServerEnv("VITE_SUPABASE_URL") ||
      `https://${projectId}.supabase.co`;
    return {
      projectId,
      url: serverUrl.replace(/\/+$/, ""),
      anonKey: serverKey,
      source: "server_env",
    };
  }

  return {
    projectId,
    url: undefined,
    anonKey: undefined,
    source: "unconfigured",
  };
}

export function resolveServerSupabaseAdminConfig(): {
  projectId: string;
  url: string | undefined;
  serviceRoleKey: string | undefined;
} {
  const projectId = resolveSupabaseProjectId();
  const serviceRoleKey =
    readServerEnv("SUPABASE_SERVICE_ROLE_KEY") ||
    readServerEnv("SUPABASE_SECRET_KEY");

  const url =
    readServerEnv("SUPABASE_URL") ||
    readServerEnv("VITE_SUPABASE_URL") ||
    (serviceRoleKey ? `https://${projectId}.supabase.co` : undefined);

  return {
    projectId,
    url: url?.replace(/\/+$/, ""),
    serviceRoleKey,
  };
}

export function resolveDatabaseMigrationUrl(): string {
  return (
    readServerEnv("SUPABASE_DB_URL") ||
    readServerEnv("DATABASE_URL") ||
    readServerEnv("LOVABLE_DB_MIGRATION_URL") ||
    ""
  );
}

export function buildPublicEnvBootScript(cfg: PublicSupabaseConfig = resolvePublicSupabaseConfig()): string {
  if (!cfg.url || !cfg.anonKey) return "";
  const payload = {
    projectId: cfg.projectId,
    supabaseUrl: cfg.url,
    supabaseAnonKey: cfg.anonKey,
  };
  return `window.__GLAVEBOX_PUBLIC_ENV__=${JSON.stringify(payload).replace(/</g, "\\u003c")};`;
}

/**
 * Generates an inline script for RootShell <head> that shares ONLY public Supabase URL + anon key
 * from server runtime env to the browser when VITE_* build-time vars weren't baked in.
 * Never includes SUPABASE_SERVICE_ROLE_KEY or any secret.
 */
export function getPublicEnvBootScript(): string {
  if (typeof window !== "undefined") {
    const existing = window.__GLAVEBOX_PUBLIC_ENV__;
    if (!existing) return "";
    return `window.__GLAVEBOX_PUBLIC_ENV__=${JSON.stringify(existing).replace(/</g, "\\u003c")};`;
  }
  return buildPublicEnvBootScript();
}
