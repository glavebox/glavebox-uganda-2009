import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

/** Product images live in a private bucket; stored values are either full URLs or bucket paths. */
export function useImageUrl(path: string | null | undefined) {
  const isUrl = !!path && /^https?:\/\//.test(path);
  const q = useQuery({
    queryKey: ["image-url", path],
    enabled: !!path && !isUrl,
    staleTime: 1000 * 60 * 50,
    queryFn: async () => {
      const { data, error } = await supabase.storage
        .from("product-images")
        .createSignedUrl(path as string, 60 * 60 * 6);
      if (error) throw error;
      return data.signedUrl;
    },
  });
  return isUrl ? path : q.data;
}

export async function uploadProductImage(file: File) {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
    throw new Error("Use a JPG, PNG or WebP image");
  }
  if (file.size > 5 * 1024 * 1024) throw new Error("Images must be under 5 MB");
  const ext = file.type.split("/")[1] ?? "jpg";
  const path = `products/${crypto.randomUUID()}.${ext}`;
  const { error } = await supabase.storage.from("product-images").upload(path, file, {
    contentType: file.type,
  });
  if (error) throw error;
  return path;
}
