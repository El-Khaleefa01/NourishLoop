import { z } from 'zod';

export const LISTING_CATEGORIES = [
  'prepared_meals',
  'bakery',
  'snacks',
  'produce',
  'drinks',
  'groceries',
  'other',
] as const;

export const profileUpdateSchema = z
  .object({
    display_name: z.string().trim().min(1).max(100).optional(),
    avatar_url: z.string().url().max(500).nullable().optional(),
    home_location: z.string().trim().max(200).nullable().optional(),
    dietary_preferences: z.array(z.string().trim().min(1).max(50)).max(20).optional(),
  })
  .refine((val) => Object.keys(val).length > 0, {
    message: 'At least one profile field must be provided',
  });

export const businessCreateSchema = z.object({
  name: z.string().trim().min(2).max(150),
  category: z.string().trim().min(2).max(80),
  description: z.string().trim().max(2000).nullable().optional(),
  logo_url: z.string().url().max(500).nullable().optional(),
  cover_url: z.string().url().max(500).nullable().optional(),
  address: z.string().trim().min(3).max(300),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  phone: z.string().trim().max(40).nullable().optional(),
  opening_hours: z.record(z.unknown()).optional(),
});

export const businessUpdateSchema = businessCreateSchema
  .partial()
  .refine((val) => Object.keys(val).length > 0, {
    message: 'At least one business field must be provided',
  });

const listingBaseSchema = z.object({
  business_id: z.string().uuid(),
  title: z.string().trim().min(2).max(150),
  description: z.string().trim().min(5).max(2000),
  category: z.string().trim().min(2).max(80),
  image_urls: z.array(z.string().url().max(500)).max(8).optional(),
  quantity_total: z.number().int().positive().max(1000),
  unit: z.string().trim().min(1).max(40),
  original_price: z.number().nonnegative().max(10_000_000).nullable().optional(),
  offer_price: z.number().nonnegative().max(10_000_000),
  is_free: z.boolean().optional().default(false),
  pickup_start: z.string().datetime({ offset: true }),
  pickup_end: z.string().datetime({ offset: true }),
  ingredients: z.string().trim().max(2000).nullable().optional(),
  allergens: z.array(z.string().trim().min(1).max(60)).max(30).optional(),
  handling_notes: z.string().trim().max(1000).nullable().optional(),
  status: z.enum(['draft', 'active']).optional().default('active'),
});

export const listingCreateSchema = listingBaseSchema
  .refine((val) => new Date(val.pickup_end) > new Date(val.pickup_start), {
    message: 'pickup_end must be after pickup_start',
    path: ['pickup_end'],
  })
  .refine((val) => !val.is_free || val.offer_price === 0, {
    message: 'offer_price must be 0 when is_free is true',
    path: ['offer_price'],
  })
  .refine(
    (val) => val.status !== 'active' || new Date(val.pickup_end) > new Date(),
    {
      message: 'An active listing must have a future pickup_end',
      path: ['pickup_end'],
    },
  );

export const listingUpdateSchema = z
  .object({
    title: z.string().trim().min(2).max(150).optional(),
    description: z.string().trim().min(5).max(2000).optional(),
    category: z.string().trim().min(2).max(80).optional(),
    image_urls: z.array(z.string().url().max(500)).max(8).optional(),
    quantity_total: z.number().int().positive().max(1000).optional(),
    unit: z.string().trim().min(1).max(40).optional(),
    original_price: z.number().nonnegative().max(10_000_000).nullable().optional(),
    offer_price: z.number().nonnegative().max(10_000_000).optional(),
    is_free: z.boolean().optional(),
    pickup_start: z.string().datetime({ offset: true }).optional(),
    pickup_end: z.string().datetime({ offset: true }).optional(),
    ingredients: z.string().trim().max(2000).nullable().optional(),
    allergens: z.array(z.string().trim().min(1).max(60)).max(30).optional(),
    handling_notes: z.string().trim().max(1000).nullable().optional(),
    status: z
      .enum(['draft', 'active', 'paused', 'sold_out', 'removed'])
      .optional(),
  })
  .refine((val) => Object.keys(val).length > 0, {
    message: 'At least one listing field must be provided',
  })
  .refine(
    (val) =>
      !val.pickup_start ||
      !val.pickup_end ||
      new Date(val.pickup_end) > new Date(val.pickup_start),
    {
      message: 'pickup_end must be after pickup_start',
      path: ['pickup_end'],
    },
  )
  .refine((val) => !val.is_free || val.offer_price === undefined || val.offer_price === 0, {
    message: 'offer_price must be 0 when is_free is true',
    path: ['offer_price'],
  });

export const reservationCreateSchema = z.object({
  listing_id: z.string().uuid(),
  quantity: z.number().int().positive().max(50),
});

export const confirmCollectionSchema = z.object({
  code: z.string().trim().min(4).max(32),
});

export const reviewCreateSchema = z.object({
  business_id: z.string().uuid(),
  reservation_id: z.string().uuid(),
  rating: z.number().int().min(1).max(5),
  body: z.string().trim().max(2000).nullable().optional(),
});

export const reviewReplySchema = z.object({
  reply: z.string().trim().min(1).max(1000),
});

export const favoriteCreateSchema = z
  .object({
    business_id: z.string().uuid().optional(),
    listing_id: z.string().uuid().optional(),
  })
  .refine(
    (val) =>
      (val.business_id !== undefined && val.listing_id === undefined) ||
      (val.business_id === undefined && val.listing_id !== undefined),
    {
      message: 'Provide exactly one of business_id or listing_id',
    },
  );

export const reportCreateSchema = z.object({
  target_type: z.enum(['listing', 'business', 'post']),
  target_id: z.string().uuid(),
  reason: z.string().trim().min(3).max(1000),
});

export const discoverQuerySchema = z
  .object({
    lat: z.coerce.number().min(-90).max(90).optional(),
    lng: z.coerce.number().min(-180).max(180).optional(),
    radius: z.coerce.number().positive().max(200).optional().default(10),
    category: z.string().trim().max(80).optional(),
    free_only: z
      .enum(['true', 'false'])
      .optional()
      .transform((v) => v === 'true'),
    sort: z
      .enum(['relevance', 'distance', 'price', 'ending_soon'])
      .optional()
      .default('relevance'),
    q: z.string().trim().max(120).optional(),
    limit: z.coerce.number().int().min(1).max(100).optional().default(30),
    offset: z.coerce.number().int().min(0).optional().default(0),
  })
  .refine(
    (val) =>
      (val.lat === undefined && val.lng === undefined) ||
      (val.lat !== undefined && val.lng !== undefined),
    {
      message: 'Both lat and lng must be provided together',
    },
  );
