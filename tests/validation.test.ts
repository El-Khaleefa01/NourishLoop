import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  businessCreateSchema,
  confirmCollectionSchema,
  discoverQuerySchema,
  favoriteCreateSchema,
  listingCreateSchema,
  listingUpdateSchema,
  profileUpdateSchema,
  reportCreateSchema,
  reservationCreateSchema,
  reviewCreateSchema,
} from '../src/lib/validation/schemas.ts';

describe('Nourish Loop validation schemas', () => {
  it('validates profile updates and rejects empty payloads', () => {
    assert.equal(profileUpdateSchema.safeParse({}).success, false);
    assert.equal(
      profileUpdateSchema.safeParse({
        display_name: 'Adaeze',
        home_location: 'Yaba, Lagos',
        dietary_preferences: ['halal'],
      }).success,
      true,
    );
  });

  it('validates business coordinates and required fields', () => {
    const valid = businessCreateSchema.safeParse({
      name: 'Mama Titi Bakery',
      category: 'bakery',
      address: '14 Herbert Macaulay Way, Yaba, Lagos',
      latitude: 6.5095,
      longitude: 3.3711,
    });
    assert.equal(valid.success, true);

    const badLat = businessCreateSchema.safeParse({
      name: 'Mama Titi Bakery',
      category: 'bakery',
      address: '14 Herbert Macaulay Way, Yaba, Lagos',
      latitude: 120,
      longitude: 3.3711,
    });
    assert.equal(badLat.success, false);
  });

  it('enforces pickup window and free-price rules on listings', () => {
    const start = new Date(Date.now() + 60_000).toISOString();
    const end = new Date(Date.now() + 3_600_000).toISOString();

    const validPaid = listingCreateSchema.safeParse({
      business_id: '33333333-3333-4333-8333-333333333301',
      title: 'Evening Bakery Pack',
      description: 'Fresh loaves and pastries from today.',
      category: 'bakery',
      quantity_total: 5,
      unit: 'packs',
      original_price: 3500,
      offer_price: 1500,
      is_free: false,
      pickup_start: start,
      pickup_end: end,
    });
    assert.equal(validPaid.success, true);

    const invalidFreePrice = listingCreateSchema.safeParse({
      business_id: '33333333-3333-4333-8333-333333333301',
      title: 'Free Puff-Puff',
      description: 'Community rescue tray.',
      category: 'snacks',
      quantity_total: 5,
      unit: 'portions',
      offer_price: 500,
      is_free: true,
      pickup_start: start,
      pickup_end: end,
    });
    assert.equal(invalidFreePrice.success, false);

    const invertedWindow = listingCreateSchema.safeParse({
      business_id: '33333333-3333-4333-8333-333333333301',
      title: 'Evening Bakery Pack',
      description: 'Fresh loaves and pastries from today.',
      category: 'bakery',
      quantity_total: 5,
      unit: 'packs',
      offer_price: 1500,
      pickup_start: end,
      pickup_end: start,
    });
    assert.equal(invertedWindow.success, false);
  });

  it('rejects empty listing updates', () => {
    assert.equal(listingUpdateSchema.safeParse({}).success, false);
  });

  it('validates reservation quantities and collection codes', () => {
    assert.equal(
      reservationCreateSchema.safeParse({
        listing_id: '44444444-4444-4444-8444-444444444401',
        quantity: 0,
      }).success,
      false,
    );
    assert.equal(
      reservationCreateSchema.safeParse({
        listing_id: '44444444-4444-4444-8444-444444444401',
        quantity: 2,
      }).success,
      true,
    );
    assert.equal(
      confirmCollectionSchema.safeParse({ code: 'AB' }).success,
      false,
    );
    assert.equal(
      confirmCollectionSchema.safeParse({ code: 'DEMO1001' }).success,
      true,
    );
  });

  it('validates discover query pairs lat and lng', () => {
    assert.equal(discoverQuerySchema.safeParse({ lat: '6.5' }).success, false);
    const okQuery = discoverQuerySchema.safeParse({
      lat: '6.5095',
      lng: '3.3711',
      radius: '5',
      sort: 'distance',
      free_only: 'true',
    });
    assert.equal(okQuery.success, true);
    if (okQuery.success) {
      assert.equal(okQuery.data.free_only, true);
      assert.equal(okQuery.data.radius, 5);
    }
  });

  it('validates reviews, favorites, and reports', () => {
    assert.equal(
      reviewCreateSchema.safeParse({
        business_id: '33333333-3333-4333-8333-333333333301',
        reservation_id: '55555555-5555-4555-8555-555555555501',
        rating: 6,
      }).success,
      false,
    );
    assert.equal(
      favoriteCreateSchema.safeParse({
        business_id: '33333333-3333-4333-8333-333333333301',
        listing_id: '44444444-4444-4444-8444-444444444401',
      }).success,
      false,
    );
    assert.equal(
      reportCreateSchema.safeParse({
        target_type: 'listing',
        target_id: '44444444-4444-4444-8444-444444444401',
        reason: 'Pickup window appears inaccurate.',
      }).success,
      true,
    );
  });
});
