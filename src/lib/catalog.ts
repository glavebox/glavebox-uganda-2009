import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { PRODUCT_FIELDS } from "@/hooks/use-shop";

export const categoriesQuery = () =>
  queryOptions({
    queryKey: ["categories"],
    staleTime: 60_000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("categories").select("id,name,slug,icon,parent_id,sort_order").order("sort_order").order("name");
      if (error) throw error;
      return data;
    },
  });

export type ShopFilters = { q?: string | undefined; cat?: string | undefined; sort?: string | undefined; deals?: boolean; featured?: boolean; limit?: number };

export const productsQuery = (f: ShopFilters) =>
  queryOptions({
    queryKey: ["products", f],
    staleTime: 30_000,
    queryFn: async () => {
      let q = supabase.from("products").select(PRODUCT_FIELDS).eq("status", "published");
      if (f.cat) {
        const { data: cat } = await supabase.from("categories").select("id").eq("slug", f.cat).maybeSingle();
        if (!cat) return [];
        const { data: subs } = await supabase.from("categories").select("id").eq("parent_id", cat.id);
        q = q.in("category_id", [cat.id, ...(subs ?? []).map((s) => s.id)]);
      }
      if (f.q) {
        const term = f.q.replace(/[%,()]/g, " ").trim();
        if (term) q = q.or(`name.ilike.%${term}%,brand.ilike.%${term}%,description.ilike.%${term}%`);
      }
      if (f.deals) q = q.not("compare_at_price", "is", null);
      if (f.featured) q = q.eq("featured", true);
      if (f.sort === "price_asc") q = q.order("price", { ascending: true });
      else if (f.sort === "price_desc") q = q.order("price", { ascending: false });
      else if (f.sort === "name") q = q.order("name");
      else q = q.order("featured", { ascending: false }).order("created_at", { ascending: false });
      const { data, error } = await q.limit(f.limit ?? 120);
      if (error) throw error;
      return f.deals ? data.filter((p) => (p.compare_at_price ?? 0) > p.price) : data;
    },
  });

export const productQuery = (slug: string) =>
  queryOptions({
    queryKey: ["product", slug],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("products").select(PRODUCT_FIELDS).eq("slug", slug).maybeSingle();
      if (error) throw error;
      return data;
    },
  });

export const zonesQuery = () =>
  queryOptions({
    queryKey: ["zones"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("delivery_zones").select("*").order("sort_order").order("name");
      if (error) throw error;
      return data;
    },
  });

export const promotionalBannersQuery = () =>
  queryOptions({
    queryKey: ["promotional-banners"],
    staleTime: 60_000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("promotional_banners")
        .select("id,title,body,cta_label,cta_path,sort_order")
        .eq("active", true)
        .order("sort_order")
        .limit(4);
      if (error) return [];
      return data ?? [];
    },
  });

export const productsByIdsQuery = (ids: string[]) =>
  queryOptions({
    queryKey: ["products-by-ids", ids],
    enabled: ids.length > 0,
    staleTime: 30_000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("products")
        .select(PRODUCT_FIELDS)
        .eq("status", "published")
        .in("id", ids);
      if (error) throw error;
      const order = new Map(ids.map((id, idx) => [id, idx]));
      return [...(data ?? [])].sort((a, b) => (order.get(a.id) ?? 99) - (order.get(b.id) ?? 99));
    },
  });

export const recommendedProductsQuery = (categoryIds: string[], excludeIds: string[]) =>
  queryOptions({
    queryKey: ["products-recommended", categoryIds, excludeIds],
    staleTime: 45_000,
    queryFn: async () => {
      let q = supabase.from("products").select(PRODUCT_FIELDS).eq("status", "published");
      if (categoryIds.length > 0) {
        q = q.in("category_id", categoryIds);
      }
      const { data, error } = await q
        .order("featured", { ascending: false })
        .order("created_at", { ascending: false })
        .limit(12);
      if (error) throw error;
      const excl = new Set(excludeIds);
      const filtered = (data ?? []).filter((p) => !excl.has(p.id));
      if (filtered.length >= 4 || categoryIds.length === 0) return filtered.slice(0, 8);
      const fallback = await supabase
        .from("products")
        .select(PRODUCT_FIELDS)
        .eq("status", "published")
        .order("created_at", { ascending: false })
        .limit(8);
      return (fallback.data ?? []).filter((p) => !excl.has(p.id)).slice(0, 8);
    },
  });
