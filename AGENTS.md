<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Glavebox architecture
- Data access goes through the browser Supabase client under RLS; privileged work (payments) uses server functions in src/lib/*.functions.ts. Why: RLS is the security boundary.
- Order totals are computed only in the `place_order` SQL function; the client never sends prices. Why: tamper-proof pricing.
- Supplier data lives in `product_sourcing` (managers only), never on `products`. Why: products are publicly readable.
- Roles live in `user_roles` (admin/manager/staff/seller) checked via has_role/is_staff/is_manager. Why: no privilege escalation.
- Product images are in the private `product-images` bucket; render via `useImageUrl` (signed URLs). Why: workspace blocks public buckets.
- Payments are marked paid only after server-side Flutterwave verification (src/lib/payments.server.ts). Why: never trust redirects.
- Brand assets live in public/brand (light/dark variants) and render via Brand.tsx using .logo-on-light/.logo-on-dark. Why: one logo source per theme, no CSS recolouring of the mark.
- Theme (light/dark/system) is set by ThemeProvider + an inline boot script on <html> before paint. Why: no flash of the wrong theme or wrong logo.
- The service worker (public/sw.js) registers in production only and never caches API, auth, checkout, Supabase or Flutterwave traffic. Why: offline browsing without stale prices or payment state.
- Brand pairs a transparent extracted CDN cube with semantic-token live typography, with light-surface and dark-surface variants; favicon uses the same cube. Why: integrate the owner's artwork without a poster tile or illegible miniature text.
