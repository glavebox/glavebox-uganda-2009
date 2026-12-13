import { createFileRoute, Link } from "@tanstack/react-router";
import { PageTitle, btnGhost, panel } from "@/components/site/Empty";

const SECTIONS = [
  { h: 'When do I pay?', p: "After you place an order, our team confirms availability and the final price. You'll then pay by MTN Mobile Money, Airtel Money, bank card or on delivery, depending on what you chose." },
  { h: 'How long does delivery take?', p: 'Items in stock usually arrive within the time shown for your delivery area. Items sourced on order show an estimated sourcing time on the product page.' },
  { h: 'How do I track my order?', p: 'Sign in and open My account → Orders, or use the Track order page with your order number.' },
  { h: 'Can I change or cancel an order?', p: 'Contact us as soon as possible. Orders can usually be changed before they are paid and sourced.' },
];

export const Route = createFileRoute("/help")({
  head: () => ({
    meta: [
      { title: "Help & FAQs — Glavebox" },
      { name: "description", content: 'Answers to common questions about ordering on Glavebox.' },
      { property: "og:title", content: "Help & FAQs — Glavebox" },
      { property: "og:description", content: 'Answers to common questions about ordering on Glavebox.' },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Page,
});

function Page() {
  return (
    <div className="mx-auto max-w-3xl">
      <PageTitle title="Help & FAQs" sub={'Answers to common questions about ordering on Glavebox.'} />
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
