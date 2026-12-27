-- Nourish Loop MVP Demo Seed Data (Nigerian local-food context)
-- Clearly labelled demo/seed accounts, businesses, listings, and one completed collection.
-- Safe to run repeatedly on a local/dev database.

do $$
declare
  v_vendor_1 uuid := '11111111-1111-4111-8111-111111111101';
  v_vendor_2 uuid := '11111111-1111-4111-8111-111111111102';
  v_consumer_1 uuid := '22222222-2222-4222-8222-222222222201';
  v_biz_1 uuid := '33333333-3333-4333-8333-333333333301';
  v_biz_2 uuid := '33333333-3333-4333-8333-333333333302';
  v_listing_1 uuid := '44444444-4444-4444-8444-444444444401';
  v_listing_2 uuid := '44444444-4444-4444-8444-444444444402';
  v_listing_3 uuid := '44444444-4444-4444-8444-444444444403';
  v_res_1 uuid := '55555555-5555-4555-8555-555555555501';
begin
  -- Demo Auth users (password: NourishDemo123! for local testing)
  insert into auth.users (
    id, instance_id, aud, role, email, encrypted_password,
    email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
    created_at, updated_at
  )
  values
    (
      v_vendor_1, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
      'demo.bakery@nourishloop.local', crypt('NourishDemo123!', gen_salt('bf')),
      now(), '{"provider":"email","providers":["email"]}'::jsonb,
      '{"role":"vendor","display_name":"Mama Titi Bakery (Demo)"}'::jsonb,
      now(), now()
    ),
    (
      v_vendor_2, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
      'demo.kitchen@nourishloop.local', crypt('NourishDemo123!', gen_salt('bf')),
      now(), '{"provider":"email","providers":["email"]}'::jsonb,
      '{"role":"vendor","display_name":"Yaba Heritage Kitchen (Demo)"}'::jsonb,
      now(), now()
    ),
    (
      v_consumer_1, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
      'demo.consumer@nourishloop.local', crypt('NourishDemo123!', gen_salt('bf')),
      now(), '{"provider":"email","providers":["email"]}'::jsonb,
      '{"role":"consumer","display_name":"Adaeze Okafor (Demo)"}'::jsonb,
      now(), now()
    )
  on conflict (id) do nothing;

  update public.profiles
  set home_location = 'Yaba, Lagos',
      dietary_preferences = array['halal']
  where id = v_consumer_1;

  -- Demo businesses in Lagos
  insert into public.businesses (
    id, owner_id, name, category, description, address, latitude, longitude,
    phone, opening_hours, verification_status
  )
  values
    (
      v_biz_1, v_vendor_1,
      'Mama Titi Bakery & Pastries (Demo)',
      'bakery',
      'Neighborhood bakery in Yaba offering fresh agege bread, meat pies, and puff-puff surplus boxes before closing.',
      '14 Herbert Macaulay Way, Yaba, Lagos',
      6.5095, 3.3711,
      '+2348000000101',
      '{"mon_sat":"07:00-20:00"}'::jsonb,
      'verified'
    ),
    (
      v_biz_2, v_vendor_2,
      'Yaba Heritage Kitchen (Demo)',
      'prepared_meals',
      'Local canteen serving jollof rice, grilled chicken, moi-moi, and plantain packs.',
      '42 Commercial Avenue, Sabo, Yaba, Lagos',
      6.5128, 3.3765,
      '+2348000000102',
      '{"mon_sun":"09:00-21:00"}'::jsonb,
      'verified'
    )
  on conflict (id) do nothing;

  -- Demo active surplus listings (NGN pricing)
  insert into public.food_listings (
    id, business_id, title, description, category,
    quantity_total, quantity_available, unit,
    original_price, offer_price, is_free,
    pickup_start, pickup_end,
    ingredients, allergens, handling_notes, status
  )
  values
    (
      v_listing_1, v_biz_1,
      'Evening Bakery Surprise Pack',
      'Assorted fresh-baked agege bread loaves, sausage rolls, and coconut buns from today''s batch.',
      'bakery',
      8, 6, 'packs',
      3500.00, 1500.00, false,
      now() - interval '15 minutes', now() + interval '4 hours',
      'Wheat flour, butter, yeast, sugar, beef filling',
      array['gluten', 'dairy'],
      'Keep sealed in paper bag; consume within 24 hours.',
      'active'
    ),
    (
      v_listing_2, v_biz_2,
      'Smoky Party Jollof & Plantain Bowl',
      'Generous surplus portion of firewood-style jollof rice with fried dodo and spiced chicken.',
      'prepared_meals',
      10, 8, 'portions',
      4200.00, 1800.00, false,
      now() - interval '10 minutes', now() + interval '3 hours',
      'Parboiled rice, tomatoes, peppers, chicken, plantain, vegetable oil',
      array[]::text[],
      'Served hot at counter; refrigerate if not eaten within 2 hours.',
      'active'
    ),
    (
      v_listing_3, v_biz_1,
      'Community Surplus Puff-Puff Tray',
      'Free community rescue portions of warm puff-puff prepared earlier today.',
      'snacks',
      5, 5, 'portions',
      1000.00, 0.00, true,
      now() - interval '5 minutes', now() + interval '2 hours',
      'Flour, sugar, yeast, nutmeg, vegetable oil',
      array['gluten'],
      'Bring a reusable container if available.',
      'active'
    )
  on conflict (id) do nothing;

  -- One demo completed collection so platform impact summary is non-zero and verifiable
  insert into public.reservations (
    id, listing_id, consumer_id, quantity, reservation_code, status,
    reserved_at, expires_at, collected_at
  )
  values (
    v_res_1, v_listing_1, v_consumer_1, 2, 'DEMO1001', 'collected',
    now() - interval '2 hours', now() + interval '4 hours', now() - interval '30 minutes'
  )
  on conflict (id) do nothing;

  insert into public.impact_events (
    listing_id, reservation_id, event_type, quantity, recorded_at
  )
  values (
    v_listing_1, v_res_1, 'collected', 2, now() - interval '30 minutes'
  )
  on conflict (reservation_id, event_type) do nothing;

  insert into public.reviews (
    consumer_id, business_id, reservation_id, rating, body
  )
  values (
    v_consumer_1, v_biz_1, v_res_1, 5,
    'Fresh loaves and quick pickup at the counter. Great value!'
  )
  on conflict (reservation_id) do nothing;
end $$;
