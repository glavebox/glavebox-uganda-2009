import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { PackageSearch } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { PageTitle, btnPrimary, inputCls, panel } from "@/components/site/Empty";

export const Route = createFileRoute("/track")({
  head: () => ({
    meta: [
      { title: "Track your order — Glavebox" },
      { name: "description", content: "Check the latest status of your Glavebox order." },
      { property: "og:title", content: "Track your order — Glavebox" },
      { property: "og:description", content: "Check the latest status of your Glavebox order." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Track,
});

function Track() {
  const { user } = useAuth();
  const navigate = useNavigate();
  return (
    <div className="mx-auto max-w-xl">
      <PageTitle title="Track your order" sub="Enter the order number from your confirmation, e.g. GB-2026-1001." />
      <div className={panel}>
        {user ? (
          <form className="grid gap-3" onSubmit={(e) => {
            e.preventDefault();
            const n = String(new FormData(e.currentTarget).get("number") ?? "").trim().toUpperCase();
            if (n) navigate({ to: "/orders/$number", params: { number: n } });
          }}>
            <label className="grid gap-1 text-sm font-semibold">Order number<input name="number" required placeholder="GB-2026-1001" className={inputCls} /></label>
            <button className={`${btnPrimary} tap-press min-h-11`}><PackageSearch className="h-4 w-4" />Track order</button>
            <Link to="/account" className="inline-flex min-h-11 items-center justify-center text-center text-sm font-semibold text-brand-blue">Or see all my orders</Link>
          </form>
        ) : (
          <div className="text-center">
            <p className="text-sm text-muted-foreground">For your privacy, sign in with the account you ordered with to see live updates.</p>
            <Link to="/auth" className={`${btnPrimary} tap-press mt-4 min-h-11`}>Sign in to track</Link>
          </div>
        )}
      </div>
    </div>
  );
}
