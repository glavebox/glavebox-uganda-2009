import { createFileRoute } from "@tanstack/react-router";
import { applyVerifiedPayment } from "@/lib/payments.server";

// Flutterwave sends the secret hash configured in its dashboard in the "verif-hash" header.
export const Route = createFileRoute("/api/public/flutterwave-webhook")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const expected = process.env["FLUTTERWAVE_WEBHOOK_HASH"];
        const got = request.headers.get("verif-hash");
        if (!expected || !got || got !== expected) return new Response("Unauthorized", { status: 401 });
        const body = (await request.json().catch(() => null)) as { data?: { id?: number } } | null;
        const id = body?.data?.id;
        if (!id) return new Response("Bad request", { status: 400 });
        await applyVerifiedPayment(id);
        return new Response("ok");
      },
    },
  },
});
