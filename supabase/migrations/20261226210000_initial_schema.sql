-- Nourish Loop MVP foundation
-- Supabase PostgreSQL schema, authorization, and transactional reservation workflow.
create extension if not exists pgcrypto;

do $$ begin
  create type public.account_role as enum ('consumer', 'vendor');
exception when duplicate_object then null; end $$;
do $$ begin
  create type public.listing_status as enum ('draft', 'active', 'paused', 'sold_out', 'expired', 'removed');
exception when duplicate_object then null; end $$;
do $$ begin
  create type public.reservation_status as enum ('reserved', 'confirmed', 'collected', 'cancelled', 'expired');
exception when duplicate_object then null; end $$;
do $$ begin
  create type public.report_status as enum ('open', 'reviewing', 'resolved', 'dismissed');
exception when duplicate_object then null; end $$;

create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end;
$$;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role public.account_role not null default 'consumer',
  display_name text not null check (length(trim(display_name)) between 1 and 100),
  avatar_url text,
  home_location text,
  dietary_preferences text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
declare requested_role text;
begin
  requested_role := coalesce(new.raw_user_meta_data ->> 'role', 'consumer');
  insert into public.profiles (id, role, display_name)
  values (
    new.id,
    case when requested_role = 'vendor' then 'vendor'::public.account_role else 'consumer'::public.account_role end,
    coalesce(nullif(trim(new.raw_user_meta_data ->> 'display_name'), ''), split_part(new.email, '@', 1), 'Nourish Loop user')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
for each row execute procedure public.handle_new_user();

create or replace function public.prevent_profile_role_change()
returns trigger language plpgsql as $$
begin
  if new.role is distinct from old.role then
    raise exception 'Account role cannot be changed directly';
  end if;
  return new;
end;
$$;
drop trigger if exists profiles_role_immutable on public.profiles;
create trigger profiles_role_immutable before update on public.profiles
for each row execute function public.prevent_profile_role_change();
drop trigger if exists profiles_updated_at on public.profiles;
create trigger profiles_updated_at before update on public.profiles
for each row execute function public.set_updated_at();

create table if not exists public.businesses (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  name text not null check (length(trim(name)) between 2 and 150),
  category text not null,
  description text,
  logo_url text,
  cover_url text,
  address text not null,
  latitude double precision not null check (latitude between -90 and 90),
  longitude double precision not null check (longitude between -180 and 180),
  phone text,
  opening_hours jsonb not null default '{}'::jsonb,
  verification_status text not null default 'unverified'
    check (verification_status in ('unverified', 'pending', 'verified', 'rejected')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists businesses_owner_idx on public.businesses(owner_id);
create index if not exists businesses_location_idx on public.businesses(latitude, longitude);
create or replace function public.prevent_vendor_verification_change()
returns trigger language plpgsql as $$
begin
  if new.verification_status is distinct from old.verification_status and auth.uid() is not null then
    raise exception 'Business verification status can only be changed by platform administration';
  end if;
  return new;
end;
$$;
drop trigger if exists businesses_verification_guard on public.businesses;
create trigger businesses_verification_guard before update on public.businesses
for each row execute function public.prevent_vendor_verification_change();
drop trigger if exists businesses_updated_at on public.businesses;
create trigger businesses_updated_at before update on public.businesses
for each row execute function public.set_updated_at();

create table if not exists public.food_listings (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  title text not null check (length(trim(title)) between 2 and 150),
  description text not null check (length(trim(description)) >= 5),
  category text not null,
  image_urls text[] not null default '{}',
  quantity_total integer not null check (quantity_total > 0),
  quantity_available integer not null check (quantity_available >= 0 and quantity_available <= quantity_total),
  unit text not null,
  original_price numeric(12,2) check (original_price is null or original_price >= 0),
  offer_price numeric(12,2) not null check (offer_price >= 0),
  is_free boolean not null default false,
  pickup_start timestamptz not null,
  pickup_end timestamptz not null,
  ingredients text,
  allergens text[] not null default '{}',
  handling_notes text,
  status public.listing_status not null default 'draft',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint listing_pickup_window_valid check (pickup_end > pickup_start),
  constraint listing_free_price_valid check (not is_free or offer_price = 0)
);
create index if not exists listings_business_idx on public.food_listings(business_id);
create index if not exists listings_discovery_idx on public.food_listings(status, pickup_end, category);
create or replace function public.prevent_listing_reactivation()
returns trigger language plpgsql as $$
begin
  if old.status in ('expired', 'removed') and new.status = 'active' then
    raise exception 'Expired or removed food cannot be relisted';
  end if;
  if new.status = 'active' and new.pickup_end <= now() then
    raise exception 'An active listing must have a future collection deadline';
  end if;
  return new;
end;
$$;
drop trigger if exists listings_reactivation_guard on public.food_listings;
create trigger listings_reactivation_guard before update on public.food_listings
for each row execute function public.prevent_listing_reactivation();
drop trigger if exists listings_updated_at on public.food_listings;
create trigger listings_updated_at before update on public.food_listings
for each row execute function public.set_updated_at();

create table if not exists public.reservations (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.food_listings(id) on delete restrict,
  consumer_id uuid not null references public.profiles(id) on delete restrict,
  quantity integer not null check (quantity > 0),
  reservation_code text not null unique default upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8)),
  status public.reservation_status not null default 'reserved',
  reserved_at timestamptz not null default now(),
  expires_at timestamptz not null,
  collected_at timestamptz,
  cancelled_at timestamptz,
  created_at timestamptz not null default now(),
  constraint reservation_expiry_valid check (expires_at > reserved_at)
);
create index if not exists reservations_consumer_idx on public.reservations(consumer_id, reserved_at desc);
create index if not exists reservations_listing_idx on public.reservations(listing_id, status);

create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  consumer_id uuid not null references public.profiles(id) on delete cascade,
  business_id uuid not null references public.businesses(id) on delete cascade,
  reservation_id uuid not null unique references public.reservations(id) on delete restrict,
  rating integer not null check (rating between 1 and 5),
  body text check (body is null or length(body) <= 2000),
  created_at timestamptz not null default now()
);
create index if not exists reviews_business_idx on public.reviews(business_id, created_at desc);

create table if not exists public.favorites (
  id uuid primary key default gen_random_uuid(),
  consumer_id uuid not null references public.profiles(id) on delete cascade,
  business_id uuid references public.businesses(id) on delete cascade,
  listing_id uuid references public.food_listings(id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint favorite_one_target check (num_nonnulls(business_id, listing_id) = 1)
);
create unique index if not exists favorites_business_unique on public.favorites(consumer_id, business_id) where business_id is not null;
create unique index if not exists favorites_listing_unique on public.favorites(consumer_id, listing_id) where listing_id is not null;

create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles(id) on delete cascade,
  target_type text not null check (target_type in ('listing', 'business', 'post')),
  target_id uuid not null,
  reason text not null check (length(trim(reason)) between 3 and 1000),
  status public.report_status not null default 'open',
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);
create index if not exists reports_status_idx on public.reports(status, created_at);

create table if not exists public.impact_events (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.food_listings(id) on delete restrict,
  reservation_id uuid not null references public.reservations(id) on delete restrict,
  event_type text not null check (event_type in ('collected')),
  quantity integer not null check (quantity > 0),
  recorded_at timestamptz not null default now(),
  unique (reservation_id, event_type)
);

-- Atomic inventory decrement: the row lock and conditional update prevent overbooking.
create or replace function public.reserve_listing(p_listing_id uuid, p_quantity integer)
returns public.reservations
language plpgsql security definer set search_path = '' as $$
declare
  v_listing public.food_listings;
  v_reservation public.reservations;
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null then raise exception 'Authentication required' using errcode = '28000'; end if;
  if not exists (select 1 from public.profiles p where p.id = v_user_id and p.role = 'consumer') then
    raise exception 'Only consumer accounts can reserve listings';
  end if;
  if p_quantity is null or p_quantity <= 0 then raise exception 'Quantity must be greater than zero'; end if;

  select * into v_listing
  from public.food_listings
  where id = p_listing_id
  for update;

  if not found then raise exception 'Listing not found' using errcode = 'P0002'; end if;
  if v_listing.status <> 'active' then raise exception 'Listing is not available'; end if;
  if now() < v_listing.pickup_start or now() >= v_listing.pickup_end then
    raise exception 'Listing is outside its collection window';
  end if;
  if v_listing.business_id in (select b.id from public.businesses b where b.owner_id = v_user_id) then
    raise exception 'A vendor cannot reserve their own listing';
  end if;
  if v_listing.quantity_available < p_quantity then
    raise exception 'Insufficient quantity available';
  end if;

  update public.food_listings
  set quantity_available = quantity_available - p_quantity,
      status = case when quantity_available - p_quantity = 0 then 'sold_out'::public.listing_status else status end
  where id = p_listing_id;

  insert into public.reservations (listing_id, consumer_id, quantity, expires_at)
  values (p_listing_id, v_user_id, p_quantity, v_listing.pickup_end)
  returning * into v_reservation;

  return v_reservation;
end;
$$;

create or replace function public.cancel_reservation(p_reservation_id uuid)
returns public.reservations
language plpgsql security definer set search_path = '' as $$
declare
  v_reservation public.reservations;
  v_listing public.food_listings;
begin
  select * into v_reservation from public.reservations
  where id = p_reservation_id and consumer_id = auth.uid()
  for update;
  if not found then raise exception 'Reservation not found' using errcode = 'P0002'; end if;
  if v_reservation.status not in ('reserved', 'confirmed') then raise exception 'Reservation cannot be cancelled'; end if;

  update public.reservations set status = 'cancelled', cancelled_at = now()
  where id = p_reservation_id returning * into v_reservation;

  select * into v_listing from public.food_listings where id = v_reservation.listing_id for update;
  if v_listing.status in ('active', 'sold_out') and now() < v_listing.pickup_end then
    update public.food_listings
    set quantity_available = least(quantity_total, quantity_available + v_reservation.quantity),
        status = case when status = 'sold_out' then 'active'::public.listing_status else status end
    where id = v_listing.id;
  end if;
  return v_reservation;
end;
$$;

create or replace function public.confirm_collection(p_reservation_id uuid, p_code text)
returns public.reservations
language plpgsql security definer set search_path = '' as $$
declare
  v_reservation public.reservations;
begin
  select r.* into v_reservation
  from public.reservations r
  join public.food_listings l on l.id = r.listing_id
  join public.businesses b on b.id = l.business_id
  where r.id = p_reservation_id
    and b.owner_id = auth.uid()
    and upper(r.reservation_code) = upper(trim(p_code))
  for update of r;

  if not found then raise exception 'Reservation or collection code is invalid' using errcode = 'P0002'; end if;
  if v_reservation.status not in ('reserved', 'confirmed') then raise exception 'Reservation is not eligible for collection'; end if;
  if now() > v_reservation.expires_at then raise exception 'Collection window has expired'; end if;

  update public.reservations
  set status = 'collected', collected_at = now()
  where id = p_reservation_id returning * into v_reservation;

  insert into public.impact_events (listing_id, reservation_id, event_type, quantity)
  values (v_reservation.listing_id, v_reservation.id, 'collected', v_reservation.quantity)
  on conflict (reservation_id, event_type) do nothing;

  return v_reservation;
end;
$$;

create or replace function public.get_impact_summary()
returns table (completed_reservations bigint, portions_collected bigint, businesses_participating bigint)
language sql stable security definer set search_path = '' as $$
  select count(distinct r.id), coalesce(sum(r.quantity), 0),
         (select count(distinct l.business_id) from public.impact_events e
          join public.food_listings l on l.id = e.listing_id)
  from public.impact_events e
  join public.reservations r on r.id = e.reservation_id;
$$;

-- RLS: public discovery exposes only business/listing data, never consumer live location or private profiles.
alter table public.profiles enable row level security;
alter table public.businesses enable row level security;
alter table public.food_listings enable row level security;
alter table public.reservations enable row level security;
alter table public.reviews enable row level security;
alter table public.favorites enable row level security;
alter table public.reports enable row level security;
alter table public.impact_events enable row level security;

create policy "Profiles are visible to their owner" on public.profiles
for select to authenticated using (id = auth.uid());
create policy "Users update their own profile" on public.profiles
for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

create policy "Businesses are publicly readable" on public.businesses
for select using (true);
create policy "Vendors create their own businesses" on public.businesses
for insert to authenticated with check (owner_id = auth.uid() and exists (
  select 1 from public.profiles p where p.id = auth.uid() and p.role = 'vendor'
));
create policy "Vendors update their own businesses" on public.businesses
for update to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "Vendors delete their own businesses" on public.businesses
for delete to authenticated using (owner_id = auth.uid());

create policy "Active listings and vendor-owned listings are readable" on public.food_listings
for select using (status = 'active' or exists (
  select 1 from public.businesses b where b.id = business_id and b.owner_id = auth.uid()
));
create policy "Vendors create listings for owned businesses" on public.food_listings
for insert to authenticated with check (exists (
  select 1 from public.businesses b where b.id = business_id and b.owner_id = auth.uid()
));
create policy "Vendors update listings for owned businesses" on public.food_listings
for update to authenticated using (exists (
  select 1 from public.businesses b where b.id = business_id and b.owner_id = auth.uid()
)) with check (exists (
  select 1 from public.businesses b where b.id = business_id and b.owner_id = auth.uid()
));
create policy "Vendors delete listings for owned businesses" on public.food_listings
for delete to authenticated using (exists (
  select 1 from public.businesses b where b.id = business_id and b.owner_id = auth.uid()
));

create policy "Consumers and listing owners can read reservations" on public.reservations
for select to authenticated using (
  consumer_id = auth.uid() or exists (
    select 1 from public.food_listings l join public.businesses b on b.id = l.business_id
    where l.id = listing_id and b.owner_id = auth.uid()
  )
);

create policy "Reviews are public" on public.reviews for select using (true);
create policy "Consumers review their own collected reservations" on public.reviews
for insert to authenticated with check (
  consumer_id = auth.uid() and exists (
    select 1 from public.reservations r
    join public.food_listings l on l.id = r.listing_id
    where r.id = reservation_id and r.consumer_id = auth.uid()
      and r.status = 'collected' and l.business_id = business_id
  )
);
create policy "Review authors can edit their reviews" on public.reviews
for update to authenticated using (consumer_id = auth.uid()) with check (
  consumer_id = auth.uid() and exists (
    select 1 from public.reservations r
    join public.food_listings l on l.id = r.listing_id
    where r.id = reservation_id and r.consumer_id = auth.uid()
      and r.status = 'collected' and l.business_id = business_id
  )
);
create policy "Review authors can delete their reviews" on public.reviews
for delete to authenticated using (consumer_id = auth.uid());

create policy "Consumers manage their own favorites" on public.favorites
for all to authenticated using (consumer_id = auth.uid()) with check (consumer_id = auth.uid());
create policy "Users create reports" on public.reports
for insert to authenticated with check (reporter_id = auth.uid());
create policy "Users read their own reports" on public.reports
for select to authenticated using (reporter_id = auth.uid());
create policy "Impact events are not directly writable by clients" on public.impact_events
for select to authenticated using (true);

revoke all on function public.reserve_listing(uuid, integer) from public;
revoke all on function public.cancel_reservation(uuid) from public;
revoke all on function public.confirm_collection(uuid, text) from public;
grant execute on function public.reserve_listing(uuid, integer) to authenticated;
grant execute on function public.cancel_reservation(uuid) to authenticated;
grant execute on function public.confirm_collection(uuid, text) to authenticated;
grant execute on function public.get_impact_summary() to anon, authenticated;

grant usage on schema public to anon, authenticated;
grant select on public.businesses, public.food_listings, public.reviews to anon, authenticated;
grant select, update on public.profiles to authenticated;
grant insert, update, delete on public.businesses to authenticated;
grant insert, delete on public.food_listings to authenticated;
-- Inventory is changed only by the transactional reservation/cancellation functions.
grant update (title, description, category, image_urls, quantity_total, unit,
  original_price, offer_price, is_free, pickup_start, pickup_end, ingredients,
  allergens, handling_notes, status) on public.food_listings to authenticated;
grant select on public.reservations to authenticated;
grant select, insert, update, delete on public.reviews, public.favorites to authenticated;
grant insert, select on public.reports to authenticated;
grant select on public.impact_events to authenticated;

comment on table public.impact_events is 'Only confirmed collections are recorded here; listings and reservations alone are not rescued-food impact.';
