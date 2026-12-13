import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import type { Session, User } from "@supabase/supabase-js";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

type Role = "admin" | "manager" | "staff" | "seller";
interface AuthState {
  user: User | null;
  session: Session | null;
  loading: boolean;
  roles: Role[];
  isStaff: boolean;
  isManager: boolean;
  isAdmin: boolean;
  isSeller: boolean;
}
const AuthCtx = createContext<AuthState>({
  user: null, session: null, loading: true, roles: [],
  isStaff: false, isManager: false, isAdmin: false, isSeller: false,
});

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    supabase.auth.getSession().then(({ data: d }) => {
      setSession(d.session);
      setLoading(false);
    });
    return () => data.subscription.unsubscribe();
  }, []);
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
  const has = (r: Role) => roles.includes(r);
  return (
    <AuthCtx.Provider
      value={{
        user, session, loading, roles,
        isAdmin: has("admin"),
        isManager: has("admin") || has("manager"),
        isStaff: has("admin") || has("manager") || has("staff"),
        isSeller: has("seller"),
      }}
    >
      {children}
    </AuthCtx.Provider>
  );
}

export const useAuth = () => useContext(AuthCtx);
