import { useImageUrl } from "@/lib/images";

export function ProductImage({ path, alt, className = "", eager = false }: { path: string | null | undefined; alt: string; className?: string; eager?: boolean }) {
  const url = useImageUrl(path);
  return (
    <div className={`relative overflow-hidden bg-gradient-to-br from-secondary to-card ${className}`}>
      {url ? (
        <img src={url} alt={alt} loading={eager ? "eager" : "lazy"} className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" />
      ) : path ? (
        <div className="h-full w-full animate-pulse bg-muted" />
      ) : (
        <div className="grid h-full w-full place-items-center font-display text-4xl font-extrabold text-navy/15">GB</div>
      )}
    </div>
  );
}
