# Nourish Loop

**Good food. Better prices. Less waste.**

Nourish Loop connects local food businesses with people looking for good food at better prices. Businesses can publish surplus portions with live quantity, offer price and collection windows; consumers can discover, reserve and collect directly from the business.

## Product roles
- **Consumer** — discover offers, check availability and pickup times, reserve portions, save listings, and review completed collections.
- **Food Partner** — a restaurant, eatery, café, bakery, grocery or food vendor that creates a business profile and publishes available food.
- Database role values remain `consumer` and `vendor`; the product-facing label for `vendor` is **Food Partner**.

## Frontend stack
- Next.js 15 App Router + React 19 + TypeScript
- Tailwind CSS foundation + custom responsive design system
- Motion for React and Lucide icons
- Supabase Auth + PostgreSQL via `@supabase/ssr`
- Google Maps JavaScript API for live business pins

## Run locally

```bash
npm install
cp .env.example .env.local
npm run dev
```

Open http://localhost:3000.

## Environment variables

```bash
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=
NEXT_PUBLIC_GOOGLE_MAPS_API_KEY=
```

Use the project's publishable key (or legacy anon key). **Never** put the Supabase service-role key in a `NEXT_PUBLIC_` variable or commit it to Git.

For Google Maps, enable Maps JavaScript API in Google Cloud, configure HTTP referrer restrictions for localhost and the production domain, and add the key to local and Vercel environments.

## Integrated product workflows
- Responsive marketing landing page, motion-led product explanation, food imagery and persistent light/dark theme.
- Consumer and Food Partner registration/sign-in with database-backed role routing and email confirmation callback.
- Food Partner onboarding with business location and coordinates.
- Live marketplace discovery with search, category filters, offer details, stock and collection windows; Google Maps uses participating business coordinates.
- Food Partner workspace: create and edit offers, pause/resume active inventory, inspect reservations and confirm collection using the Consumer's one-time code.
- Consumer workspace: reservation history, collection code, cancellation through the transactional RPC, and reviews after confirmed collection.
- Listing detail: live availability, quantity selection, atomic reservation RPC, persistent favorites, business directions, ingredients, allergens and handling notes.
- Honest loading, empty and error states; no fabricated offers or impact totals.

## Backend integration contract

Khalifa's Supabase migration and API contract are the source of truth:
- `profiles.role`: `consumer` or `vendor`
- Auth signup metadata: `display_name`, `role`
- `businesses`: business profile and map coordinates
- `food_listings`: active offers, quantity, prices, images and pickup windows
- `reserve_listing(p_listing_id, p_quantity)`
- `cancel_reservation(p_reservation_id)`
- `confirm_collection(p_reservation_id, p_code)`
- `get_impact_summary()`

See [docs/backend-api-contract.md](docs/backend-api-contract.md) and [docs/frontend-integration.md](docs/frontend-integration.md).

## Deployment readiness
Configure the three environment variables in Vercel, verify the Supabase Auth Site URL and redirect URL allowlist, enable Maps JavaScript API, then run:

```bash
npm run typecheck
npm run lint
npm run build
```

The frontend does not invent sample offers or impact totals. Discovery stays empty until real active listings are available. Reservations use the backend's atomic inventory RPC; cancellation restores eligible stock, and only Food Partner-confirmed collections count toward impact. Favorites and reviews are stored in the existing database tables.

## Product boundaries
- The MVP supports reservation and customer collection, not delivery dispatch or online payments.
- Food safety, ingredients and allergens must come from the business, not image inference or AI.
- Consumer precise location is never exposed to Food Partners.
- Impact is counted only after a Food Partner confirms collection.
