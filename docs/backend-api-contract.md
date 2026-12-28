# Nourish Loop backend API contract

This repository uses Supabase Auth + PostgreSQL. The SQL migration is the source of truth for the MVP data model and transactional operations.

## Authentication and roles
- Supabase Auth email/password signup and sign-in.
- Signup metadata: `display_name` and `role` (`consumer` or `vendor`).
- A database trigger creates the matching profile. The role is immutable through normal profile updates.
- The UI label is **Food Partner** (restaurant, eatery, café, bakery or other food business); the database role remains **vendor**.
- Never accept a client-supplied owner, consumer identity, role, price, or inventory value as authoritative.

## MVP operations

| Capability | Supabase operation | Authorization |
|---|---|---|
| Read/update own profile | `profiles` select/update | Own profile only |
| Create/manage business | `businesses` insert/select/update/delete | Vendor owns business |
| Discover active offers | `food_listings` select | Public active listings |
| Create/manage offers | `food_listings` insert/update/delete | Vendor owns parent business |
| Reserve portions | RPC `reserve_listing(p_listing_id, p_quantity)` | Authenticated consumer; atomic inventory lock |
| View orders | `reservations` select | Consumer or owning vendor |
| Cancel order | RPC `cancel_reservation(p_reservation_id)` | Reservation owner |
| Confirm collection | RPC `confirm_collection(p_reservation_id, p_code)` | Owning vendor + matching one-time code |
| Reviews | `reviews` select/insert | Public read; consumer must own collected reservation |
| Favourites | `favorites` CRUD | Consumer owns row |
| Report content | `reports` insert/select | Reporter owns report |
| Platform impact | RPC `get_impact_summary()` | Public aggregate only |

## Reservation lifecycle
`reserved -> collected`, `reserved -> cancelled`, or `confirmed -> cancelled/collected`.
Collection is recorded only by the owning vendor through the collection RPC. Only that operation creates an `impact_events` row. Expiry automation and vendor acceptance/confirmation can be added once the frontend workflow is agreed.

## Listing rules
- Required: title, description, category, quantity/unit, offer price (zero only when explicitly free), pickup start/end, business.
- Pickup end must be after pickup start. A listing cannot be reserved outside its pickup window.
- Available quantity is constrained to 0..total quantity.
- The reservation RPC locks the listing row and decrements inventory in the same transaction.
- Cancellation restores inventory only while the listing remains active/sold out and the pickup window remains open.
- Do not infer ingredients, allergens, storage history, freshness, or food safety from photos or AI.

## Discovery
Filter active listings by category and pickup window. Use business latitude/longitude for distance sorting; calculate straight-line distance in the client or a server query. Do not expose a consumer's precise live location to vendors.

## Environment
Use the Supabase project URL and publishable/anon key in the frontend environment. Service-role credentials must remain server-side and must never be committed. Apply migrations with the Supabase CLI after linking the intended project.

## Backend security follow-up before production

The current `reservations` SELECT policy allows both a Consumer and the owning Food Partner to read reservation rows. Because `reservation_code` is stored on that same row, the owning Food Partner can retrieve the code through the Supabase Data API even though the frontend workspace does not request or display it. Do not rely on the UI omission as access control. Before production, isolate code retrieval to the Consumer (for example, a narrowly scoped authenticated RPC or private code table) while keeping `confirm_collection(p_reservation_id, p_code)` as the Food Partner verification path. This frontend integration intentionally does not change Khalifa's schema or policies.
