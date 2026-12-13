import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "./use-auth";

export const PRODUCT_FIELDS =
  "id,name,slug,description,brand,price,compare_at_price,image_url,availability,sourcing_days,featured,category_id,created_at,categories(name,slug)";

export function useCart() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["cart", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("cart_items")
        .select(`quantity, product_id, products(${PRODUCT_FIELDS})`)
        .order("created_at");
      if (error) throw error;
      return data;
    },
  });
}

export function useWishlist() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["wishlist", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("wishlist_items")
        .select(`product_id, products(${PRODUCT_FIELDS})`)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });
}

function useRequireUser() {
  const { user } = useAuth();
  const navigate = useNavigate();
  return () => {
    if (!user) {
      toast("Sign in to continue", { description: "Create a free account or sign in to save items." });
      navigate({ to: "/auth" });
      return null;
    }
    return user;
  };
}

export function useAddToCart() {
  const qc = useQueryClient();
  const requireUser = useRequireUser();
  return useMutation({
    mutationFn: async ({ productId, quantity = 1 }: { productId: string; quantity?: number }) => {
      const user = requireUser();
      if (!user) return false;
      const { data: existing } = await supabase
        .from("cart_items").select("quantity").eq("product_id", productId).maybeSingle();
      const next = Math.min(99, (existing?.quantity ?? 0) + quantity);
      const { error } = await supabase
        .from("cart_items")
        .upsert({ user_id: user.id, product_id: productId, quantity: next });
      if (error) throw error;
      return true;
    },
    onSuccess: (ok) => {
      if (ok) {
        toast.success("Added to your cart");
        qc.invalidateQueries({ queryKey: ["cart"] });
      }
    },
    onError: () => toast.error("Couldn't add that item. Please try again."),
  });
}

export function useSetCartQty() {
  const qc = useQueryClient();
  const { user } = useAuth();
  return useMutation({
    mutationFn: async ({ productId, quantity }: { productId: string; quantity: number }) => {
      if (!user) return;
      if (quantity <= 0) {
        const { error } = await supabase.from("cart_items").delete().eq("product_id", productId);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from("cart_items").update({ quantity: Math.min(99, quantity) }).eq("product_id", productId);
        if (error) throw error;
      }
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["cart"] }),
    onError: () => toast.error("Couldn't update your cart."),
  });
}

export function useToggleWishlist() {
  const qc = useQueryClient();
  const requireUser = useRequireUser();
  return useMutation({
    mutationFn: async ({ productId, saved }: { productId: string; saved: boolean }) => {
      const user = requireUser();
      if (!user) return null;
      if (saved) {
        const { error } = await supabase.from("wishlist_items").delete().eq("product_id", productId);
        if (error) throw error;
        return "removed";
      }
      const { error } = await supabase.from("wishlist_items").insert({ user_id: user.id, product_id: productId });
      if (error) throw error;
      return "added";
    },
    onSuccess: (r) => {
      if (!r) return;
      toast(r === "added" ? "Saved to your wishlist" : "Removed from wishlist");
      qc.invalidateQueries({ queryKey: ["wishlist"] });
    },
  });
}
