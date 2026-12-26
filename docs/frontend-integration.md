# Frontend integration notes

## Role naming
Use **Food Partner** in all customer-facing UI. It covers restaurants, eateries, cafés, bakeries and other participating food businesses without making the account type sound restricted to restaurant owners.

The database continues to use the existing `vendor` enum value. Frontend signup sends `role: "vendor"` and `display_name` in Supabase Auth user metadata; the database trigger creates the corresponding profile row.

## Live discovery query
The landing page reads from the existing backend schema:
- `food_listings`: active status, pickup end in the future, available quantity above zero.
- Related `businesses`: public name, address, latitude, longitude and category.
- Sort by pickup start; do not display expired, sold-out, draft or paused listings.
- Price and stock are taken from the database, not generated on the client.
- The first image in `image_urls` is used when present. A generic food photograph is only a visual fallback for listings without an uploaded image.

## Food Partner onboarding
The current onboarding form inserts a row into `businesses` using the authenticated user ID as `owner_id`. It collects business name, category, description, address, coordinates and optional phone. Browser geolocation is optional; manual coordinates are accepted. The database RLS policy remains responsible for enforcing that only vendor accounts can create a business.

## Google Maps
The map reads business coordinates from the live listing query and renders one marker per distinct business. The consumer's location is not sent to the database or to Food Partners. The optional “Find near me” action requests browser geolocation only to calculate approximate distances in the current browser session.

Set `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` and enable Maps JavaScript API in Google Cloud. Restrict the key by HTTP referrer and API. Without the key, the page explains the missing configuration rather than showing fake pins.

## Auth redirect setup
In Supabase Authentication URL Configuration:
- Set the production Site URL to the deployed Nourish Loop domain.
- Add local and production callback URLs ending in `/auth/callback` to the redirect allowlist.
- Confirm signup email links use the app's callback route when using email confirmation.

## Still to integrate
- Reservation UI using `reserve_listing` and cancellation using `cancel_reservation`.
- Consumer order history and Food Partner reservation/collection management.
- Persistent favorites and reviews.
- Realtime listing refresh.
- Food Partner listing creation/editing UI and image upload/storage.
- Persistent waitlist only if a waitlist table or service is agreed with the backend owner.

## Design references
- [Too Good To Go](https://www.toogoodtogo.com/) — surplus-food marketplace positioning and urgency around available portions.
- [OLIO](https://olioapp.com/) — community-led redistribution and local discovery.
- [Google Maps Platform](https://developers.google.com/maps/documentation/javascript) — map and marker interaction.
- [Unsplash](https://unsplash.com/) — temporary editorial food photography used in the marketing sections; replace with original Nourish Loop photography when available.
