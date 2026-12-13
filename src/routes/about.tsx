import { createFileRoute, Link } from "@tanstack/react-router";
import { PageTitle, btnGhost, panel } from "@/components/site/Empty";

const SECTIONS = [
  { h: 'Who we are', p: 'Glavebox makes it simpler to discover products, compare options and order with confidence — starting in Greater Kampala and growing across Uganda.' },
  { h: 'How we work', p: 'Many products are sourced on demand from trusted suppliers. We confirm availability and the final price with you before taking payment, then source, pack and deliver your order.' },
  { h: 'Our promise', p: 'Honest prices in UGX, clear updates at every step, and real people to help when you need it.' },
];

export const Route = createFileRoute("/about")({
  head: () => ({
    meta: [
      { title: "About Glavebox — Glavebox" },
      { name: "description", content: 'Glavebox is a multi-category online marketplace for customers in Uganda.' },
      { property: "og:title", content: "About Glavebox — Glavebox" },
      { property: "og:description", content: 'Glavebox is a multi-category online marketplace for customers in Uganda.' },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Page,
});

function Page() {
  return (
    <div className="mx-auto max-w-3xl">
      <PageTitle title="About Glavebox" sub={'Glavebox is a multi-category online marketplace for customers in Uganda.'} />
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
