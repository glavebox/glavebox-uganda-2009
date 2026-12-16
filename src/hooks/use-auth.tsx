import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import type { Session, User } from "@supabase/supabase-js";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";

export type Role =
  | "super_admin"
  | "admin"
  | "order_manager"
  | "product_manager"
  | "supplier_manager"
  | "finance_manager"
  | "support_manager"
  | "delivery_manager"
  | "manager"
  | "staff"
  | "seller";

const ADMIN_STAFF_ROLES: Role[] = [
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

interface AuthState {
  user: User | null;
  session: Session | null;
  loading: boolean;
  roles: Role[];
  isSuperAdmin: boolean;
  isAdmin: boolean;
  isManager: boolean;
  isStaff: boolean;
  isSeller: boolean;
  hasRole: (r: Role) => boolean;
}

const AuthCtx = createContext<AuthState>({
  user: null,
  session: null,
  loading: true,
  roles: [],
  isSuperAdmin: false,
  isAdmin: false,
  isManager: false,
  isStaff: false,
  isSeller: false,
  hasRole: () => false,
});

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const qc = useQueryClient();
  const router = useRouter();

  useEffect(() => {
    let mounted = true;
    const { data } = supabase.auth.onAuthStateChange((event, s) => {
      if (!mounted) return;
      setSession(s);
      if (event === "SIGNED_IN" || event === "SIGNED_OUT" || event === "USER_UPDATED") {
        router.invalidate();
        if (event !== "SIGNED_OUT") qc.invalidateQueries();
      }
    });
    supabase.auth.getSession().then(({ data: d }) => {
      if (!mounted) return;
      setSession(d.session);
      setLoading(false);
    });
    return () => {
      mounted = false;
      data.subscription.unsubscribe();
    };
  }, [qc, router]);

  const user = session?.user ?? null;
  const rolesQ = useQuery({
    queryKey: ["my-roles", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase.from("user_roles").select("role").eq("user_id", user!.id);
      if (error) throw error;
      return data.map((r) => r.role as Role);
    },
  });

  const roles = user ? (rolesQ.data ?? []) : [];
  const hasRole = (r: Role) => roles.includes(r);
  const isSuperAdmin = hasRole("super_admin");
  const isAdmin = isSuperAdmin || hasRole("admin");
  const isManager = isAdmin || hasRole("manager");
  const isStaff = roles.some((r) => ADMIN_STAFF_ROLES.includes(r));

  return (
    <AuthCtx.Provider
      value={{
        user,
        session,
        loading,
        roles,
        isSuperAdmin,
        isAdmin,
        isManager,
        isStaff,
        isSeller: hasRole("seller"),
        hasRole,
      }}
    >
      {children}
    </AuthCtx.Provider>
  );
}

export const useAuth = () => useContext(AuthCtx);
