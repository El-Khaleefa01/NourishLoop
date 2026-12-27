-- Nourish Loop MVP: discovery, business impact, vendor confirmation, expiry, review replies, and storage
-- Builds on 20261226210000_initial_schema.sql

-- 1. Haversine distance in kilometers
create or replace function public.haversine_distance_km(
  p_lat1 double precision,
  p_lng1 double precision,
  p_lat2 double precision,
  p_lng2 double precision
)
returns double precision
language sql immutable strict as $$
  select 6371.0 * 2.0 * asin(sqrt(least(1.0,
    power(sin(radians((p_lat2 - p_lat1) / 2.0)), 2) +
    cos(radians(p_lat1)) * cos(radians(p_lat2)) *
    power(sin(radians((p_lng2 - p_lng1) / 2.0)), 2)
  )));
$$;

-- 2. Nearby & filtered discovery RPC
create or replace function public.discover_listings(
  p_lat double precision default null,
  p_lng double precision default null,
  p_radius_km double precision default 10,
  p_category text default null,
  p_free_only boolean default false,
  p_sort text default 'relevance',
  p_search text default null,
  p_limit integer default 30,
  p_offset integer default 0
)
returns table (
  id uuid,
  business_id uuid,
  title text,
  description text,
  category text,
  image_urls text[],
  quantity_total integer,
  quantity_available integer,
  unit text,
  original_price numeric(12,2),
  offer_price numeric(12,2),
  is_free boolean,
  pickup_start timestamptz,
  pickup_end timestamptz,
  ingredients text,
  allergens text[],
  handling_notes text,
  status public.listing_status,
  created_at timestamptz,
  business_name text,
  business_category text,
  business_address text,
  business_latitude double precision,
  business_longitude double precision,
  business_logo_url text,
  business_verification_status text,
  distance_km double precision
)
language sql stable security definer set search_path = '' as $$
  with base as (
    select
      l.id,
      l.business_id,
      l.title,
      l.description,
      l.category,
      l.image_urls,
      l.quantity_total,
      l.quantity_available,
      l.unit,
      l.original_price,
      l.offer_price,
      l.is_free,
      l.pickup_start,
      l.pickup_end,
      l.ingredients,
      l.allergens,
      l.handling_notes,
      l.status,
      l.created_at,
      b.name as business_name,
      b.category as business_category,
      b.address as business_address,
      b.latitude as business_latitude,
      b.longitude as business_longitude,
      b.logo_url as business_logo_url,
      b.verification_status as business_verification_status,
      case
        when p_lat is not null and p_lng is not null then
          public.haversine_distance_km(p_lat, p_lng, b.latitude, b.longitude)
        else null
      end as distance_km
    from public.food_listings l
    join public.businesses b on b.id = l.business_id
    where l.status = 'active'
      and l.quantity_available > 0
      and l.pickup_end > now()
      and (p_category is null or trim(p_category) = '' or lower(l.category) = lower(trim(p_category)))
      and (not coalesce(p_free_only, false) or l.is_free = true)
      and (
        p_search is null
        or trim(p_search) = ''
        or l.title ilike '%' || trim(p_search) || '%'
        or l.description ilike '%' || trim(p_search) || '%'
        or b.name ilike '%' || trim(p_search) || '%'
      )
  )
  select *
  from base
  where (
    p_lat is null
    or p_lng is null
    or p_radius_km is null
    or p_radius_km <= 0
    or distance_km <= p_radius_km
  )
  order by
    case when p_sort = 'distance' and distance_km is not null then distance_km end asc nulls last,
    case when p_sort = 'price' then offer_price end asc,
    case when p_sort = 'ending_soon' then pickup_end end asc,
    created_at desc
  limit greatest(1, least(coalesce(p_limit, 30), 100))
  offset greatest(0, coalesce(p_offset, 0));
$$;

-- 3. Business-level impact & creator dashboard metrics (only completed collections count as rescued impact)
create or replace function public.get_business_impact(p_business_id uuid)
returns table (
  business_id uuid,
  completed_reservations bigint,
  portions_collected bigint,
  recovered_value numeric(14,2),
  active_listings bigint,
  pending_reservations bigint,
  total_listings bigint,
  unsold_expired_portions bigint,
  average_rating numeric(3,2),
  review_count bigint
)
language sql stable security definer set search_path = '' as $$
  select
    p_business_id as business_id,
    coalesce((
      select count(distinct r.id)
      from public.impact_events e
      join public.reservations r on r.id = e.reservation_id
      join public.food_listings l on l.id = e.listing_id
      where l.business_id = p_business_id
    ), 0) as completed_reservations,
    coalesce((
      select sum(e.quantity)
      from public.impact_events e
      join public.food_listings l on l.id = e.listing_id
      where l.business_id = p_business_id
    ), 0) as portions_collected,
    coalesce((
      select sum(e.quantity * l.offer_price)
      from public.impact_events e
      join public.food_listings l on l.id = e.listing_id
      where l.business_id = p_business_id
    ), 0)::numeric(14,2) as recovered_value,
    coalesce((
      select count(*)
      from public.food_listings l
      where l.business_id = p_business_id
        and l.status = 'active'
        and l.pickup_end > now()
    ), 0) as active_listings,
    coalesce((
      select count(*)
      from public.reservations r
      join public.food_listings l on l.id = r.listing_id
      where l.business_id = p_business_id
        and r.status in ('reserved', 'confirmed')
        and r.expires_at > now()
    ), 0) as pending_reservations,
    coalesce((
      select count(*)
      from public.food_listings l
      where l.business_id = p_business_id
    ), 0) as total_listings,
    coalesce((
      select sum(l.quantity_available)
      from public.food_listings l
      where l.business_id = p_business_id
        and (l.status = 'expired' or (l.status in ('active', 'sold_out') and l.pickup_end <= now()))
    ), 0) as unsold_expired_portions,
    (
      select round(avg(rv.rating)::numeric, 2)
      from public.reviews rv
      where rv.business_id = p_business_id
    ) as average_rating,
    coalesce((
      select count(*)
      from public.reviews rv
      where rv.business_id = p_business_id
    ), 0) as review_count;
$$;

-- 4. Optional vendor reservation confirmation (reserved -> confirmed)
create or replace function public.confirm_reservation(p_reservation_id uuid)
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
  for update of r;

  if not found then
    raise exception 'Reservation not found' using errcode = 'P0002';
  end if;
  if v_reservation.status <> 'reserved' then
    raise exception 'Only pending reservations can be confirmed';
  end if;
  if now() >= v_reservation.expires_at then
    raise exception 'Collection window has expired';
  end if;

  update public.reservations
  set status = 'confirmed'
  where id = p_reservation_id
  returning * into v_reservation;

  return v_reservation;
end;
$$;

-- 5. Expire stale listings and no-show reservations (intended for server/cron execution)
create or replace function public.expire_stale_records()
returns table (expired_listings integer, expired_reservations integer)
language plpgsql security definer set search_path = '' as $$
declare
  v_listings integer := 0;
  v_reservations integer := 0;
begin
  update public.food_listings
  set status = 'expired'
  where status in ('active', 'sold_out')
    and pickup_end <= now();
  get diagnostics v_listings = row_count;

  update public.reservations
  set status = 'expired'
  where status in ('reserved', 'confirmed')
    and expires_at <= now();
  get diagnostics v_reservations = row_count;

  return query select v_listings, v_reservations;
end;
$$;

-- 6. Vendor reply support on reviews (protected by RPC so consumers cannot forge replies and vendors cannot edit ratings)
alter table public.reviews
  add column if not exists vendor_reply text check (vendor_reply is null or length(trim(vendor_reply)) between 1 and 1000),
  add column if not exists vendor_replied_at timestamptz;

create or replace function public.reply_to_review(p_review_id uuid, p_reply text)
returns public.reviews
language plpgsql security definer set search_path = '' as $$
declare
  v_review public.reviews;
  v_trimmed text := trim(coalesce(p_reply, ''));
begin
  if length(v_trimmed) < 1 or length(v_trimmed) > 1000 then
    raise exception 'Reply must be between 1 and 1000 characters';
  end if;

  select rv.* into v_review
  from public.reviews rv
  join public.businesses b on b.id = rv.business_id
  where rv.id = p_review_id
    and b.owner_id = auth.uid()
  for update of rv;

  if not found then
    raise exception 'Review not found or unauthorized' using errcode = 'P0002';
  end if;

  update public.reviews
  set vendor_reply = v_trimmed,
      vendor_replied_at = now()
  where id = p_review_id
  returning * into v_review;

  return v_review;
end;
$$;

-- Permissions for new RPCs
revoke all on function public.haversine_distance_km(double precision, double precision, double precision, double precision) from public;
grant execute on function public.haversine_distance_km(double precision, double precision, double precision, double precision) to anon, authenticated;

revoke all on function public.discover_listings(double precision, double precision, double precision, text, boolean, text, text, integer, integer) from public;
grant execute on function public.discover_listings(double precision, double precision, double precision, text, boolean, text, text, integer, integer) to anon, authenticated;

revoke all on function public.get_business_impact(uuid) from public;
grant execute on function public.get_business_impact(uuid) to anon, authenticated;

revoke all on function public.confirm_reservation(uuid) from public;
grant execute on function public.confirm_reservation(uuid) to authenticated;

revoke all on function public.reply_to_review(uuid, text) from public;
grant execute on function public.reply_to_review(uuid, text) to authenticated;

revoke all on function public.expire_stale_records() from public, anon, authenticated;
grant execute on function public.expire_stale_records() to service_role;

-- 7. Supabase Storage buckets and RLS policies for food images, profile avatars, and business media
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('avatars', 'avatars', true, 5242880, array['image/jpeg', 'image/png', 'image/webp']),
  ('business-media', 'business-media', true, 5242880, array['image/jpeg', 'image/png', 'image/webp']),
  ('listing-images', 'listing-images', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

do $$ begin
  create policy "Public read access for Nourish Loop media"
  on storage.objects for select
  using (bucket_id in ('avatars', 'business-media', 'listing-images'));
exception when duplicate_object then null; end $$;

do $$ begin
  create policy "Authenticated users upload media to their own folder"
  on storage.objects for insert to authenticated
  with check (
    bucket_id in ('avatars', 'business-media', 'listing-images')
    and (storage.foldername(name))[1] = auth.uid()::text
  );
exception when duplicate_object then null; end $$;

do $$ begin
  create policy "Authenticated users update their own media"
  on storage.objects for update to authenticated
  using (
    bucket_id in ('avatars', 'business-media', 'listing-images')
    and (storage.foldername(name))[1] = auth.uid()::text
  )
  with check (
    bucket_id in ('avatars', 'business-media', 'listing-images')
    and (storage.foldername(name))[1] = auth.uid()::text
  );
exception when duplicate_object then null; end $$;

do $$ begin
  create policy "Authenticated users delete their own media"
  on storage.objects for delete to authenticated
  using (
    bucket_id in ('avatars', 'business-media', 'listing-images')
    and (storage.foldername(name))[1] = auth.uid()::text
  );
exception when duplicate_object then null; end $$;
