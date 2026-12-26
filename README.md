# Nourish Loop

**Good food. Better prices. Less waste.**

A local-first surplus-food marketplace connecting nearby food businesses with people looking for good food at better prices.

## Frontend

The frontend is built with Next.js App Router, React, TypeScript, Tailwind CSS, Motion for React, and Lucide icons.

### Run locally

```bash
npm install
npm run dev
```

Open http://localhost:3000.

### Available scripts

- `npm run dev` — start the development server
- `npm run build` — create a production build
- `npm run start` — run the production build
- `npm run lint` — run ESLint
- `npm run typecheck` — run TypeScript checks

## Current frontend scope

- Responsive marketing landing page
- Animated hero and section reveals
- Food discovery preview with category filtering
- Save/favourite interaction (local UI state only)
- List/map preview switch
- Creator onboarding call-to-action
- Early-access form interaction (not persisted yet)

The food cards and map are currently illustrative frontend previews. They are not live listings and do not represent real businesses, prices, stock, or locations. The early-access form currently provides local confirmation only.

## Backend integration contract

Supabase is the source of truth for authentication and marketplace data. See [docs/backend-api-contract.md](docs/backend-api-contract.md).

- Supabase role: `consumer` or `vendor`
- UI language: `consumer` or `creator` (map creator to backend role `vendor`)
- Reservations: call `reserve_listing(p_listing_id, p_quantity)`
- Cancellation: call `cancel_reservation(p_reservation_id)`
- Collection verification: call `confirm_collection(p_reservation_id, p_code)`
- Impact: use `get_impact_summary()`; only completed collections count as rescued food

Copy `.env.example` to `.env.local` when Supabase and Google Maps credentials are ready. Never commit secrets or service-role keys.

## Important product boundaries

- The MVP supports reservation and collection, not delivery dispatch or online payments.
- Do not invent food-safety claims from images or AI output.
- Do not present sample food cards as live inventory.
- Do not expose a consumer's precise live location to vendors.
