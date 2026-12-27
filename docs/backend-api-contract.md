# Nourish Loop backend API contract

This repository uses Supabase Auth + PostgreSQL + Next.js App Router Route Handlers (`/api/*`).
The SQL migrations in `supabase/migrations/` are the source of truth for the MVP data model, Row Level Security (RLS), and transactional operations.

## Authentication and roles
- Supabase Auth email/password signup and sign-in.
- Signup metadata: `display_name` and `role` (`consumer` or `vendor`).
- A database trigger creates the matching profile. The role is immutable through normal profile updates.
- The UI label may say **Creator**; the database role is **vendor**.
- Route Handlers accept either Supabase SSR cookies or an `Authorization: Bearer <access_token>` header.
- Never accept a client-supplied owner, consumer identity, role, price, or inventory value as authoritative.

## Next.js API Route Handlers

| Area | Endpoint | Method(s) | Auth / Role | Notes |
|---|---|---|---|---|
| Health | `/api/health` | `GET` | Public | Service health check |
| Profile | `/api/profile` | `GET`, `PATCH` | Authenticated | Reads/updates own profile (`role` immutable) |
| Businesses | `/api/businesses` | `GET`, `POST` | Public `GET`; `vendor` `POST` | `GET ?mine=true` returns owned businesses |
| Business detail | `/api/businesses/:id` | `GET`, `PATCH`, `DELETE` | Public `GET`; owner `vendor` | `verification_status` guarded by trigger |
| Business reviews | `/api/businesses/:id/reviews` | `GET` | Public | Reviews with reviewer display name/avatar |
| Business impact | `/api/businesses/:id/impact` | `GET` | Public | Calls `get_business_impact(p_business_id)` |
| Listings | `/api/listings` | `GET`, `POST` | Public `GET` (active); `vendor` `POST` | `GET ?mine=true` returns vendor's listings |
| Listing detail | `/api/listings/:id` | `GET`, `PATCH`, `DELETE` | Public `GET` (active); owner `vendor` | Expired/removed cannot be relisted |
| Pause listing | `/api/listings/:id/pause` | `POST` | Owner `vendor` | Sets listing `status` to `paused` |
| Discovery | `/api/discover` | `GET` | Public | Calls `discover_listings(...)` with `lat`, `lng`, `radius`, `category`, `free_only`, `sort`, `q`, `limit`, `offset` |
| Reservations | `/api/reservations` | `GET`, `POST` | Authenticated; `consumer` `POST` | `POST` calls atomic `reserve_listing(p_listing_id, p_quantity)` |
| Reservation detail | `/api/reservations/:id` | `GET` | Consumer or owning vendor | Protected by RLS |
| Confirm reservation | `/api/reservations/:id/confirm` | `POST` | Owning `vendor` | Calls `confirm_reservation(p_reservation_id)` (`reserved -> confirmed`) |
| Cancel reservation | `/api/reservations/:id/cancel` | `POST` | Owning `consumer` | Calls `cancel_reservation(p_reservation_id)` and restores inventory if active |
| Confirm collection | `/api/reservations/:id/confirm-collection` | `POST` | Owning `vendor` | Calls `confirm_collection(p_reservation_id, p_code)` and records `impact_events` |
| Reviews | `/api/reviews` | `POST` | `consumer` | Must own a `collected` reservation for the business |
| Review reply | `/api/reviews/:id/reply` | `POST` | Owning `vendor` | Calls `reply_to_review(p_review_id, p_reply)` |
| Favorites | `/api/favorites` | `GET`, `POST`, `DELETE` | Authenticated | Consumer's saved businesses/listings |
| Reports | `/api/reports` | `GET`, `POST` | Authenticated | Report misleading/unsafe listings, businesses, or posts |
| Platform impact | `/api/impact/summary` | `GET` | Public | Calls `get_impact_summary()` |
| Expiry job | `/api/cron/expire` | `POST` | `Bearer CRON_SECRET` | Calls `expire_stale_records()` via service role |

## Response envelope
- Success: `{ "data": <payload> }`
- Error: `{ "error": { "code": "<ERROR_CODE>", "message": "<human-readable message>", "details": <optional> } }`

## Reservation lifecycle
`reserved -> confirmed -> collected`, `reserved -> collected`, `reserved -> cancelled`, `confirmed -> cancelled`, or `expired`.
Collection is recorded only by the owning vendor through `confirm_collection`. Only that operation creates an `impact_events` row.

## Listing rules
- Required: title, description, category, quantity/unit, offer price (zero only when explicitly free), pickup start/end, business.
- Pickup end must be after pickup start. A listing cannot be reserved outside its pickup window.
- Available quantity is constrained to `0..quantity_total`.
- `reserve_listing` locks the listing row (`FOR UPDATE`) and decrements inventory in the same transaction.
- Cancellation restores inventory only while the listing remains `active`/`sold_out` and the pickup window remains open.
- Do not infer ingredients, allergens, storage history, freshness, or food safety from photos or AI.

## Discovery & privacy
Filter active listings by category, free-only, search term, and pickup window via `discover_listings`. Use business latitude/longitude for Haversine distance sorting (`distance_km`). Never expose a consumer's precise live location to vendors.

## Storage buckets
- `avatars`: user profile photos (public read, owner-scoped `<uid>/...` write)
- `business-media`: business logos and covers (public read, owner-scoped `<uid>/...` write)
- `listing-images`: surplus food listing photos (public read, owner-scoped `<uid>/...` write)

## Environment
Use `.env.example` as the template for `.env.local`. Keep `SUPABASE_SERVICE_ROLE_KEY` and `CRON_SECRET` strictly server-side and never commit them.
