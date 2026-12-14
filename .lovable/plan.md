# GLAVEBOX marketplace rebuild plan

## Review boundary

Review this plan before any implementation. No app code, live records, permissions or sign-in settings were changed during this audit. Implement one phase at a time, test it and report results before continuing.

Read all supplied product, master prompt, schema, route, UX, sequence, acceptance and reference documents, plus the motion brief. IMG_0945.png contains the approved logo inside phone interface chrome: use the extracted mark, not the screenshot.

## 1. Audit findings

Preserve React 19, TypeScript, TanStack Start/Router/Query, Tailwind 4, Radix/shadcn, Zod and Recharts. Lovable Cloud already provides the requested Supabase-based Postgres/Auth/Storage; do not create a disconnected backend.

All 16 application tables have RLS. Existing accounts, addresses, user-owned carts/wishlists, SQL order creation, purchase snapshots, history/timeline, sellers, support and basic tabbed administration are useful foundations.

Live counts: **zero products, delivery zones, orders and administrators**. No Maison Reeve found in scanned source/public/docs. Browser: registration renders, signed-out admin redirects, empty shop has no overflow at 390px. Actual signup/email/checkout are untested. Auth return URLs include published/previews; email enablement/confirmation remain unverified. Flutterwave credentials are absent from supplied inventory.

Priority findings from code/policies:
- Authenticated users can call `claim_first_admin`; account exposes it and no admin exists. Replace public claiming with owner-approved provisioning.
- Customer order SELECT includes internal notes; detail query uses `*`. Separate restricted operations and safe customer fields.
- Staff can update arbitrary order payment status. Require verified payment or authorized, reasoned, audited reconciliation.
- Anonymous Storage access covers all product images, including drafts. Restrict visibility and signed URLs.
- `place_order` lacks idempotency keys/cart and coupon locks. Add transactional concurrency/replay protection.
- Margin uses current supplier cost and zero for unknown costs; snapshot costs and report incomplete margin honestly.
- Other gaps: missing password confirmation/consent, suppressed errors, hard deletion, unconfirmed default delivery ETA and missing pagination.

These are findings, not fixes; signed-in exploit/isolation tests remain pending.

## 2. Architecture

```text
Mobile shopping | Desktop shopping | Separate admin console
                  TanStack Router + Query
          Validated RLS/transactional operations
             Secure server functions + Postgres
         Lovable Cloud Auth / private Storage / data
          Verified payments / email / signed webhooks
```

Separate shopping/admin shells; no shopping footer/season controls inside admin. Feature modules cover identity/catalogue/cart/checkout/orders/operations/content/reporting. Loaders/Query own reads; writes invalidate affected records/metrics. Session data never enters shared caches. Handlers validate identity/permissions independently of UI guards. Keep helpers/tests outside routes and use existing accessible controls/lightweight CSS motion.

## 3. Database evolution

Additive migrations preserve existing IDs/names/order references and integer UGX values. Inspect defaults, constraints, grants, indexes and triggers first. Do not blindly duplicate the kit's equivalent tables.

**Preserve/extend:**
- `profiles`, `addresses`: private customer data, validation, atomic defaults and audited support access.
- `user_roles`: retain admin/manager/staff/seller; audited grants, no customer elevation.
- `categories`, `products`: active/archive state, media, SKU, unique slugs, metadata and availability verification. Add limited availability; hidden maps to publication visibility. Preserve taxonomy until approved.
- `cart_items`, `wishlist_items`: keep owner/product model; integer quantity rules and atomic updates. Guest carts require durable scoped ownership and verified merge.
- `orders`, `order_items`: idempotency, currency, complete immutable snapshots and authoritative totals.
- `order_events`: extend existing history with actor/old-new status/public reason; no duplicate timeline.
- `payments`: unique provider references and audited verification/reconciliation.
- `delivery_zones`, `discount_codes`: concurrency-safe fees/coupons; unknown delivery is not free.
- `product_sourcing`, seller applications/messages: preserve private operations and ownership.

**New concepts:** `product_images` (many media per product); private `suppliers` and `sourcing_records` (supplier/product/order/item confirmations and costs); `order_operations` (one restricted internal record per order); `deliveries` (fulfilment/assignment/evidence); `content_posts` (authored draft/published/archived posts/banners/CTAs); append-only `admin_audit_logs` (actor/action/entity/time/reason/redacted changes); separately protected public/private settings. Secrets never become readable settings.

Index owners/foreign keys/date-sorted lists. Time-dependent validation uses triggers. Preserve order states/history, add missing review/customer-confirmation/dispatch/refund distinctions and enforce allowed transitions. Final price changes require customer acceptance. Do not blindly rename columns/enums or duplicate existing equivalents.

## 4. Route map

- Public: `/`, `/shop`, `/category/$slug`, `/search`, `/product/$slug`, `/cart`, `/track-order`, `/about`, `/contact`, `/help`, `/delivery`, `/returns`, `/privacy`, `/terms`, published posts.
- Identity: `/login`, `/register`, `/forgot-password`, public `/reset-password`; retain `/auth`.
- Customer: `/checkout`, protected `/order-confirmation/$orderId`, `/account` with `/profile`, `/addresses`, `/orders`, `/orders/$orderId`, `/wishlist` children.
- Admin: `/admin` overview and children for orders/products/categories/availability/customers/suppliers/content/promotions/payments/delivery/analytics/audit-log/team/settings.
- Preserve existing tracking, order-number, wishlist, deals, seller and admin-tab URLs with compatibility redirects/adapters.
- Tracking requires ownership; guest access requires verified possession and minimal output, never reference alone.

## 5. Security and integrations

- Own-row customer policies; published-only public data; role/assignment-scoped operations. Never return supplier costs/internal notes/private settings to customers.
- Client/server Zod validation; derive owner/actor from validated session; reject role/ownership mass assignment. Every privileged handler verifies permissions independently.
- Audit sensitive price/publishing/order/payment/role/supplier/content/settings/suspension actions with redacted changes; normal admins cannot alter history.
- Owner-approved verified first-admin provisioning, no public role choice/self-claim; protect last-admin removal.
- Verify email/password, confirmation/resend/reset, session/logout and return URLs without silently disabling confirmation. Inbox receipt needs mailbox evidence.
- Signed webhooks and provider verification check amount/currency/reference/order; retries cannot duplicate or downgrade settlement. Manual receipt requires authorized actor, reason and audit.
- Validate image type/size/path and authorize drafts/signed URLs; minimize personal data in exports.
- Use platform/provider abuse safeguards and transactional idempotency, not custom backend rate-limiting infrastructure.
- Preserve existing sellers; no unapproved separate supplier portal.

## 6. Two visual experiences and motion

Disciplined red/white/near-black, neutral surfaces, legible type and semantic focus/status tokens. Real product imagery leads; no invented reviews, discounts, stock, delivery or metrics.

**Mobile:** compact logo/search header, bottom navigation, readable grid/filter sheets, touch feedback and one-column checkout. Admin uses operational cards or labeled scrollable data, not tiny tables.

**Desktop:** wide search/categories, filter sidebar, gallery/purchase columns and two-column checkout. Admin has collapsible sidebar, utility bar, date filters, readable tables/charts.

Keep respectful Kampala seasonal accents/Islamic estimate notices, but move prominent shopping preview controls into admin appearance settings.

Reusable actual-state identity/page/product/image/cart/checkout/admin loaders and restrained drawers/press/success/error feedback. Approved logo stays recognizable. No fake progress, forced intro delays or loaders without real work. Respect reduced motion, keyboard focus, stable layouts and browser navigation.

## 7. Implementation sequence and test gates

1. **Foundation/security:** close admin claiming, private order/media exposure; separate shells/tokens/loading primitives and preserve old links. Test permissions and both layouts.
2. **Identity:** additive migrations, validation/confirmation/reset/session flows and audited roles. Test two real registrations, inbox receipt, direct unauthorized requests and customer isolation.
3. **Catalogue:** published search/category/filter/sort/pagination, multi-image management and wishlist. Test real product CRUD, combined discovery filters and draft/media isolation.
4. **Commerce:** durable carts, atomic quantity/merge handling, checkout review, eligible delivery/payment methods, idempotent orders, confirmation/history/tracking. Test concurrent/replayed submissions, price changes, unavailable items, coupon limits, immutable snapshots and order isolation.
5. **Admin:** every requested module, sourcing/fulfilment/content, defined real analytics, audited reconciliation/settings/roles and safe exports. Test CRUD, role boundaries and audit entries; no dead controls.
6. **Release:** supplied acceptance tests at 360/390/430/768/1024/1280/1440px; keyboard/mobile-keyboard/reduced-motion/error/offline checks; RLS/Storage/secrets review and published-domain verification.

Add business-rule tests and real browser-flow checks per phase. Stop, fix failed gates, then continue; report evidence and blockers after each phase. Scheduling requires a real scheduler; conversion analytics requires reliable consent-aware instrumentation. Suspension must actually restrict access.

## 8. Owner inputs and release gate

Needed: verified owner account, two accessible test mailboxes, real catalogue, delivery rules, business/legal details and payment setup. Secrets stay in secure settings, not chat. Confirm guest-checkout policy before changing ownership/schema.

No production-readiness claim until required authentication/email, commerce, isolation, admin audit and configuration tests pass. Final report lists routes/schema/features, exact tested flows, integrations, remaining limitations and secure provisioning/deployment steps.
