# Nourish Loop

**Rescue food. Restore value. Reduce waste.**

A local-first surplus-food marketplace for nearby discovery, reservation, and customer collection.

## Backend foundation
- Supabase Auth with `consumer` / `vendor` (Creator) roles.
- PostgreSQL schema, Row Level Security, and Storage buckets (`avatars`, `business-media`, `listing-images`).
- Business and surplus-listing ownership checks.
- Atomic reservation, cancellation, vendor confirmation, and collection-verification RPCs.
- Nearby Haversine discovery (`discover_listings`) and business/platform impact metrics based only on completed collections.
- Next.js App Router API Route Handlers under `src/app/api/*` with Zod input validation.

## Setup & database migrations
1. Copy `.env.example` to `.env.local` and fill in your Supabase URL, anon/publishable key, and service-role key.
2. Install dependencies: `npm install`.
3. Install the Supabase CLI, authenticate, and link this repository: `supabase link --project-ref YOUR_PROJECT_REF`.
4. Push migrations: `supabase db push`.
5. (Optional local dev) Load demo seed data from `supabase/seed.sql`.
6. Run validation tests: `npm test`.

See [backend API contract](docs/backend-api-contract.md).

## Important
Do not commit `.env`, `.env.local`, service-role keys, database passwords, or other secrets. Do not claim food is safe based on an image or AI output. This MVP supports reservation and collection, not delivery dispatch or online payments.
