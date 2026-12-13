import { createFileRoute, Link } from "@tanstack/react-router";
import { PageTitle, btnGhost, panel } from "@/components/site/Empty";

const SECTIONS = [
  { h: 'Faulty or wrong items', p: "If an item arrives damaged, faulty or different from what you ordered, contact us within 7 days of delivery with your order number and photos. We'll arrange a replacement or refund." },
  { h: 'Change of mind', p: "Unused items in original packaging may be returned within 7 days where the supplier allows it. Some items, such as personal care products, can't be returned for hygiene reasons." },
  { h: 'Refunds', p: 'Approved refunds are paid back to the original payment method. Mobile Money refunds are usually processed within a few working days.' },
];

export const Route = createFileRoute("/returns")({
  head: () => ({
    meta: [
      { title: "Returns policy — Glavebox" },
      { name: "description", content: 'Our approach to returns, refunds and order issues.' },
      { property: "og:title", content: "Returns policy — Glavebox" },
      { property: "og:description", content: 'Our approach to returns, refunds and order issues.' },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Page,
});

function Page() {
  return (
    <div className="mx-auto max-w-3xl">
      <PageTitle title="Returns policy" sub={'Our approach to returns, refunds and order issues.'} />
      <div className="grid gap-4">
        {SECTIONS.map((s, i) => (
          <section key={s.h} className={`${panel} animate-rise`} style={{ animationDelay: `${i * 70}ms` }}>
            <h2 className="text-lg font-extrabold">{s.h}</h2>
            <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{s.p}</p>
          </section>
        ))}
      </div>
      <Link to="/contact" className={`${btnGhost} mt-6`}>Still need help? Contact us</Link>
    </div>
  );
}
