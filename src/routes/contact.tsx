import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { CheckCircle2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { PageTitle, btnPrimary, inputCls, panel } from "@/components/site/Empty";

export const Route = createFileRoute("/contact")({
  head: () => ({
    meta: [
      { title: "Contact Glavebox — Customer support" },
      { name: "description", content: "Questions about a product, an order or selling on Glavebox? Send us a message." },
      { property: "og:title", content: "Contact Glavebox" },
      { property: "og:description", content: "Send the Glavebox team a message." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Contact,
});

function Contact() {
  const { user } = useAuth();
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  return (
    <div className="mx-auto max-w-2xl">
      <PageTitle title="Contact us" sub="Ask about a product, an order, or request something you can't find. Our team replies by email or phone." />
      <div className={panel}>
        {done ? (
          <div className="animate-rise py-8 text-center"><CheckCircle2 className="mx-auto h-12 w-12 text-success" /><h2 className="mt-3 text-xl font-extrabold">Message received</h2><p className="text-sm text-muted-foreground">Thanks — we'll get back to you soon.</p></div>
        ) : (
          <form className="grid gap-3 sm:grid-cols-2" onSubmit={async (e) => {
            e.preventDefault();
            const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
            setBusy(true);
            const { error } = await supabase.from("contact_messages").insert({
              name: (f["name"] ?? "").slice(0, 120), email: (f["email"] ?? "").slice(0, 200), phone: (f["phone"] ?? "").slice(0, 20),
              topic: f["topic"] ?? "General", message: (f["message"] ?? "").slice(0, 3000), ...(user ? { user_id: user.id } : {}),
            });
            setBusy(false);
            if (error) return void toast.error("Couldn't send your message. Please try again.");
            setDone(true);
          }}>
            <label className="grid gap-1 text-sm font-semibold">Name<input name="name" required maxLength={120} className={inputCls} /></label>
            <label className="grid gap-1 text-sm font-semibold">Email<input name="email" type="email" required defaultValue={user?.email ?? ""} className={inputCls} /></label>
            <label className="grid gap-1 text-sm font-semibold">Phone (optional)<input name="phone" className={inputCls} /></label>
            <label className="grid gap-1 text-sm font-semibold">Topic<select name="topic" className={inputCls}><option>General</option><option>Order help</option><option>Product request</option><option>Returns</option><option>Selling on Glavebox</option></select></label>
            <label className="grid gap-1 text-sm font-semibold sm:col-span-2">Message<textarea name="message" required rows={5} maxLength={3000} className={inputCls} /></label>
            <button disabled={busy} className={`${btnPrimary} justify-self-start`}>{busy ? "Sending…" : "Send message"}</button>
          </form>
        )}
      </div>
    </div>
  );
}
