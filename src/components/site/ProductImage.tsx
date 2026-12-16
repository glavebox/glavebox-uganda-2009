import { useState } from "react";
import { useImageUrl } from "@/lib/images";

export function ProductImage({ path, alt, className = "", eager = false }: { path: string | null | undefined; alt: string; className?: string; eager?: boolean }) {
  const url = useImageUrl(path);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);

  return (
    <div className={`relative overflow-hidden bg-gradient-to-br from-secondary to-card ${className}`}>
      {url && !failed ? (
        <>
          {!loaded && <div className="absolute inset-0 animate-pulse bg-muted" />}
          <img
            src={url}
            alt={alt}
            referrerPolicy="no-referrer"
            loading={eager ? "eager" : "lazy"}
            onLoad={() => setLoaded(true)}
            onError={() => setFailed(true)}
            className={`h-full w-full object-cover transition-[transform,opacity] duration-300 group-hover:scale-105 ${
              loaded ? "opacity-100" : "opacity-0"
            }`}
          />
        </>
      ) : path && !failed ? (
        <div className="h-full w-full animate-pulse bg-muted" />
      ) : (
        <div className="grid h-full w-full place-items-center font-display text-4xl font-extrabold text-navy/15">GB</div>
      )}
    </div>
  );
}
