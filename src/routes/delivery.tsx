import { createFileRoute, Link } from "@tanstack/react-router";
import { PageTitle, btnGhost, panel } from "@/components/site/Empty";

const SECTIONS = [
  { h: 'Where we deliver', p: 'We currently deliver across Greater Kampala, with more areas in Uganda coming soon. Available areas appear at checkout.' },
  { h: 'Delivery fees', p: 'The fee depends on your delivery area and is shown at checkout before you place your order. Any free-delivery offers are shown there too.' },
  { h: 'On the day', p: 'Our rider will call the phone number on your order. Please make sure someone is available to receive the delivery.' },
];

export const Route = createFileRoute("/delivery")({
  head: () => ({
    meta: [
      { title: "Delivery information — Glavebox" },
      { name: "description", content: 'Where we deliver and how fees work.' },
      { property: "og:title", content: "Delivery information — Glavebox" },
      { property: "og:description", content: 'Where we deliver and how fees work.' },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Page,
});

function Page() {
  return (
    <div className="mx-auto max-w-3xl">
      <PageTitle title="Delivery information" sub={'Where we deliver and how fees work.'} />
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
