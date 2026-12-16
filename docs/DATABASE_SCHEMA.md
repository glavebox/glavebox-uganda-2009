# Glavebox Database Schema & Backend Setup Guide

## Architecture Overview
Glavebox uses PostgreSQL via Supabase with Row Level Security (RLS) enforced on every table and server-side functions (`src/lib/*.server.ts`, `src/lib/*.functions.ts`) handling privileged workflows such as Flutterwave payment verification, email delivery, and role-based admin operations.

## Modules & Tables

### A. User Management & RBAC
- `profiles`: Customer & staff profile metadata (`full_name`, `email`, `phone`, `avatar_url`, `account_status`, `customer_type`, `default_address_id`).
- `addresses` (view `user_addresses`): Saved delivery addresses linked to `delivery_zones`.
- `user_preferences`: Theme, currency (`UGX`), marketing & SMS preferences.
- `user_sessions`: Active device/session metadata.
- `user_roles`: Role assignments (`super_admin`, `admin`, `order_manager`, `product_manager`, `supplier_manager`, `finance_manager`, `support_manager`, `delivery_manager`, `manager`, `staff`, `seller`).
- `role_permissions`: Granular permission matrix mapped to each role.
- `account_status_history`, `customer_support_profiles`: Account suspension audit & VIP/support notes.

### B. Product Management
- `categories` (views `product_categories`, `product_subcategories`): Hierarchical category tree.
- `products`: Marketplace listings (`sku`, `name`, `slug`, `description`, `brand`, `price`, `regular_price`, `compare_at_price`, `wholesale_price`, `discount_percent`, `condition`, `availability`, `stock_qty`, `status`, `featured`, `supplier_id`).
- `product_images`, `product_variations`, `product_attributes`, `product_inventory`, `product_tags`, `product_reviews`, `product_questions`, `wishlist_items` (`product_wishlists`).

### C. Supplier Management
- `suppliers`, `supplier_contacts`, `supplier_products`, `supplier_price_lists`, `supplier_documents`, `supplier_orders`, `supplier_performance`, `seller_applications`, `product_sourcing` (confidential cost/margin data restricted to managers).

### D. Shopping, Orders & Payments
- `carts`, `cart_items`, `cart_lines`.
- `orders`, `order_items`, `order_events` (`order_status_history`).
- `payments` (`order_payments`), `payment_transactions`, `refunds`, `cancellations`.
- Order placement runs transactionally via the `place_order` SQL RPC using an idempotency `checkout_key` and server-computed prices.

### E. Delivery Management
- `delivery_partners` (`boda_boda`, `direct`, `third_party`, GPS fields `current_lat`/`current_lng`), `delivery_zones`, `delivery_fees`, `delivery_assignments`, `delivery_tracking_events`.

### F. Marketing, Support, Email & Auditing
- `discount_codes`, `promotions`, `promotional_banners`, `announcements`, `newsletter_subscribers`, `notifications`, `notification_preferences`, `contact_messages`, `support_tickets`.
- `admin_audit_logs` (`admin_activity_logs`), `admin_notifications`, `system_settings`, `storefront_settings`, `email_templates`, `email_logs`.

## Required External Credentials (`.env`)
1. **Supabase**:
   - `SUPABASE_URL`, `VITE_SUPABASE_URL`
   - `SUPABASE_PUBLISHABLE_KEY`, `VITE_SUPABASE_PUBLISHABLE_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY` (server-side only)
   - `SUPABASE_PROJECT_ID`, `VITE_SUPABASE_PROJECT_ID`
2. **SMTP / Email Provider** (for transactional & auth emails):
   - `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`
   - OR `RESEND_API_KEY` + `SMTP_FROM` (e.g., `Glavebox <notifications@glavebox.com>`)
   - Configure the same SMTP settings in **Supabase Dashboard -> Authentication -> SMTP Settings** so Supabase Auth verification and password-reset emails send from your verified Glavebox domain.
3. **Flutterwave Payments**:
   - `FLUTTERWAVE_SECRET_KEY` (server-side only)
   - `FLUTTERWAVE_WEBHOOK_HASH` (server-side webhook signature verification)
