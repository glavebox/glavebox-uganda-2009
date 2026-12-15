import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { ChevronRight } from "lucide-react";
import { categoriesQuery } from "@/lib/catalog";
import { categoryIcon } from "@/lib/category-icons";

export const Route = createFileRoute("/categories")({
  head: () => ({
    meta: [
      { title: "All categories — Glavebox" },
      { name: "description", content: "Browse every Glavebox category — fashion, electronics, home, beauty and more, delivered across Greater Kampala." },
      { property: "og:title", content: "All categories — Glavebox" },
      { property: "og:description", content: "Browse every Glavebox category." },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(categoriesQuery()),
  component: Categories,
});

function Categories() {
  const { data: cats } = useSuspenseQuery(categoriesQuery());
  return (
    <div>
      <h1 className="text-2xl font-extrabold tracking-tight text-balance md:text-3xl">All categories</h1>
      <p className="mt-1 text-sm text-muted-foreground">Pick a department to start shopping.</p>
      <ul className="mt-5 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {cats.map((c) => {
          const Icon = categoryIcon(c.slug);
          return (
            <li key={c.id}>
              <Link to="/shop" search={{ cat: c.slug }} className="flex min-h-16 items-center gap-4 rounded-2xl border bg-card p-3 transition hover:border-brand-red">
                <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-brand-red/10 text-brand-red"><Icon className="h-6 w-6" /></span>
                <span className="min-w-0 flex-1 font-bold">{c.name}</span>
                <ChevronRight className="h-5 w-5 text-muted-foreground" />
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
