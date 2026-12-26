# Nourish Loop

**Rescue food. Restore value. Reduce waste.**

A local-first surplus-food marketplace for nearby discovery, reservation, and customer collection.

## Backend foundation
- Supabase Auth with consumer/vendor roles.
- PostgreSQL schema and Row Level Security.
- Business and surplus-listing ownership.
- Atomic reservation, cancellation, and collection-verification RPCs.
- Impact metrics based only on completed collections.

## Apply the database migration
1. Install the Supabase CLI and authenticate.
2. Link this repository to the intended Supabase project: `supabase link --project-ref YOUR_PROJECT_REF`.
3. Run `supabase db push` to apply migrations.
4. Configure Auth email/password and the frontend environment variables.

See [backend API contract](docs/backend-api-contract.md).

## Important
Do not commit `.env`, service-role keys, database passwords, or other secrets. Do not claim food is safe based on an image or AI output. This MVP supports reservation and collection, not delivery dispatch or online payments.
