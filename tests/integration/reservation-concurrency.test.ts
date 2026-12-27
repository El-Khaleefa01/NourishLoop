import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createClient } from '@supabase/supabase-js';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

const hasEnv = Boolean(url && anonKey && serviceKey);

describe(
  'Supabase reservation & concurrency integration',
  { skip: !hasEnv && 'Set NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, and SUPABASE_SERVICE_ROLE_KEY to run integration tests' },
  () => {
    it('prevents overbooking under concurrent reservations and verifies collection', async () => {
      const admin = createClient(url!, serviceKey!, {
        auth: { persistSession: false, autoRefreshToken: false },
      });

      const suffix = Date.now();
      const vendorEmail = `vendor.${suffix}@nourishloop.test`;
      const consumerAEmail = `consumer.a.${suffix}@nourishloop.test`;
      const consumerBEmail = `consumer.b.${suffix}@nourishloop.test`;
      const password = 'TestPassword123!';

      const { data: vUser } = await admin.auth.admin.createUser({
        email: vendorEmail,
        password,
        email_confirm: true,
        user_metadata: { role: 'vendor', display_name: 'Test Vendor' },
      });
      const { data: aUser } = await admin.auth.admin.createUser({
        email: consumerAEmail,
        password,
        email_confirm: true,
        user_metadata: { role: 'consumer', display_name: 'Consumer A' },
      });
      const { data: bUser } = await admin.auth.admin.createUser({
        email: consumerBEmail,
        password,
        email_confirm: true,
        user_metadata: { role: 'consumer', display_name: 'Consumer B' },
      });

      try {
        const vendorClient = createClient(url!, anonKey!);
        await vendorClient.auth.signInWithPassword({ email: vendorEmail, password });

        const consumerA = createClient(url!, anonKey!);
        await consumerA.auth.signInWithPassword({ email: consumerAEmail, password });

        const consumerB = createClient(url!, anonKey!);
        await consumerB.auth.signInWithPassword({ email: consumerBEmail, password });

        const { data: biz, error: bizErr } = await vendorClient
          .from('businesses')
          .insert({
            owner_id: vUser.user!.id,
            name: `Test Kitchen ${suffix}`,
            category: 'prepared_meals',
            address: 'Yaba, Lagos',
            latitude: 6.51,
            longitude: 3.37,
          })
          .select('*')
          .single();
        assert.ifError(bizErr);

        const now = Date.now();
        const { data: listing, error: listErr } = await vendorClient
          .from('food_listings')
          .insert({
            business_id: biz.id,
            title: 'Last Portion Jollof',
            description: 'Single final portion for concurrency test.',
            category: 'prepared_meals',
            quantity_total: 1,
            quantity_available: 1,
            unit: 'portion',
            offer_price: 1200,
            is_free: false,
            pickup_start: new Date(now - 60_000).toISOString(),
            pickup_end: new Date(now + 3_600_000).toISOString(),
            status: 'active',
          })
          .select('*')
          .single();
        assert.ifError(listErr);

        // Concurrent attempts for the single remaining portion
        const [resA, resB] = await Promise.all([
          consumerA.rpc('reserve_listing', { p_listing_id: listing.id, p_quantity: 1 }),
          consumerB.rpc('reserve_listing', { p_listing_id: listing.id, p_quantity: 1 }),
        ]);

        const successes = [resA, resB].filter((r) => !r.error);
        const failures = [resA, resB].filter((r) => Boolean(r.error));
        assert.equal(successes.length, 1);
        assert.equal(failures.length, 1);

        const winningReservation = successes[0].data;

        // Wrong code must fail
        const badConfirm = await vendorClient.rpc('confirm_collection', {
          p_reservation_id: winningReservation.id,
          p_code: 'WRONGCODE',
        });
        assert.ok(badConfirm.error);

        // Correct code must succeed
        const goodConfirm = await vendorClient.rpc('confirm_collection', {
          p_reservation_id: winningReservation.id,
          p_code: winningReservation.reservation_code,
        });
        assert.ifError(goodConfirm.error);
        assert.equal(goodConfirm.data.status, 'collected');
      } finally {
        if (vUser.user) await admin.auth.admin.deleteUser(vUser.user.id);
        if (aUser.user) await admin.auth.admin.deleteUser(aUser.user.id);
        if (bUser.user) await admin.auth.admin.deleteUser(bUser.user.id);
      }
    });
  },
);
