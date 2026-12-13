# Glavebox — Setup, Admin & Deployment Guide

## Architecture
- TanStack Start (React 19) app, deployed by Lovable to a global edge runtime with HTTPS.
- Lovable Cloud: Postgres database with row-level security on every table, email/password auth, private image storage (`product-images`).
- Prices are computed inside the database (`place_order`), never trusted from the browser.
- Supplier name, reference, cost and notes live in `product_sourcing`, readable only by admins/managers.

## Roles
| Role | Can do |
| --- | --- |
| admin | Everything, incl. team roles and seller approvals |
| manager | Products, categories, supplier costs/margins, delivery zones, discounts, orders |
| staff | Process orders, read seller applications and messages |
| seller | Submit listings (always reviewed before going live), see their orders and sales |

## First-time admin setup
1. Open the site → Account → create an account and confirm your email.
2. On My account, press **Become administrator** (only shown while no admin exists).
3. Admin → Delivery: add your delivery areas and fees (checkout stays closed until one exists).
4. Admin → Products: add products, upload images, set supplier details, publish.
5. Admin → Team: give other people staff/manager/admin roles (they must register first).

## Sourcing workflow
Customer places order (status *Being reviewed*, no payment) → staff confirm supplier & final price, adjust delivery fee/discount, write a message, set *Confirmed* → customer pays online (or on delivery) → *Payment received* → *Sourcing* → assign rider, *Out for delivery* → *Delivered* → *Completed*. Every status change is logged on the customer's order page.

## Payments (Flutterwave — MTN MoMo, Airtel Money, cards)
Requires a Flutterwave account. Add `FLUTTERWAVE_SECRET_KEY` and `FLUTTERWAVE_WEBHOOK_HASH` as secrets, and set the webhook URL in Flutterwave to:
`https://<your-domain>/api/public/flutterwave-webhook`
Payments are only marked paid after the transaction is re-verified with Flutterwave (amount, currency, reference). Until keys are added, customers see "online payment isn't switched on yet" and staff can record payments manually.

## Deployment & domain
Publish from Lovable. Connect a custom domain in Project Settings → Domains; HTTPS certificates are issued automatically.

## Backups
Lovable Cloud takes daily database snapshots (Cloud → Database → Backups). Product images are stored separately in storage; export them periodically.

## Testing checklist
- Register, confirm email, sign in/out, reset password.
- Add delivery area, product (with image) → appears in Shop, search, category filter, sort.
- Add to cart, change quantity, wishlist, apply discount code, place order.
- Admin: confirm order with message → customer sees update and Pay button.
- Seller: apply → admin approves → seller submits listing → admin approves → listing live.

## Still needs external credentials
- Flutterwave secret key + webhook hash (online payments).
- Custom domain DNS.
- Optional: a custom email sender domain for account emails.
