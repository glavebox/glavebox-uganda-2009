import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { btnPrimary, inputCls, panel } from "@/components/site/Empty";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { title: "Set a new password — Glavebox" },
      { name: "description", content: "Choose a new password for your Glavebox account." },
      { property: "og:title", content: "Set a new password — Glavebox" },
      { property: "og:description", content: "Choose a new password for your Glavebox account." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Reset,
});

function Reset() {
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();
  return (
    <div className={`${panel} mx-auto mt-6 max-w-md`}>
      <h1 className="text-2xl font-extrabold">Set a new password</h1>
      <form className="mt-5 grid gap-3" onSubmit={async (e) => {
        e.preventDefault();
        const password = String(new FormData(e.currentTarget).get("password") ?? "");
        setBusy(true);
        const { error } = await supabase.auth.updateUser({ password });
        setBusy(false);
        if (error) return void toast.error(error.message);
        toast.success("Password updated");
        navigate({ to: "/account" });
      }}>
        <label className="grid gap-1 text-sm font-semibold">New password<input name="password" type="password" minLength={8} required className={inputCls} /></label>
        <button disabled={busy} className={btnPrimary}>Save password</button>
      </form>
    </div>
  );
}
