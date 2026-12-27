import {
  fail,
  isUuid,
  mapSupabaseError,
  ok,
  parseJsonBody,
  requireAuth,
} from '@/lib/api/response';
import type { Favorite } from '@/lib/supabase/types';
import { favoriteCreateSchema } from '@/lib/validation/schemas';

export async function GET(request: Request) {
  const auth = await requireAuth(request);
  if (auth.error) return auth.error;

  const { data, error } = await auth.context.supabase
    .from('favorites')
    .select(
      '*, businesses(id, name, category, address, logo_url, verification_status), food_listings(id, title, category, offer_price, is_free, pickup_end, status)',
    )
    .eq('consumer_id', auth.context.user.id)
    .order('created_at', { ascending: false })
    .returns<Favorite[]>();

  if (error) return mapSupabaseError(error);
  return ok(data ?? []);
}

export async function POST(request: Request) {
  const auth = await requireAuth(request);
  if (auth.error) return auth.error;

  const bodyResult = await parseJsonBody(request);
  if (bodyResult.error) return bodyResult.error;

  const parsed = favoriteCreateSchema.safeParse(bodyResult.data);
  if (!parsed.success) {
    return fail(
      'VALIDATION_ERROR',
      'Invalid favorite payload',
      400,
      parsed.error.flatten(),
    );
  }

  const { data, error } = await auth.context.supabase
    .from('favorites')
    .insert({
      consumer_id: auth.context.user.id,
      business_id: parsed.data.business_id ?? null,
      listing_id: parsed.data.listing_id ?? null,
    })
    .select('*')
    .single<Favorite>();

  if (error) return mapSupabaseError(error);
  return ok(data, 201);
}

export async function DELETE(request: Request) {
  const auth = await requireAuth(request);
  if (auth.error) return auth.error;

  const { searchParams } = new URL(request.url);
  const id = searchParams.get('id');
  const businessId = searchParams.get('business_id');
  const listingId = searchParams.get('listing_id');

  let query = auth.context.supabase
    .from('favorites')
    .delete()
    .eq('consumer_id', auth.context.user.id);

  if (id) {
    if (!isUuid(id)) return fail('VALIDATION_ERROR', 'Invalid favorite ID', 400);
    query = query.eq('id', id);
  } else if (businessId) {
    if (!isUuid(businessId)) return fail('VALIDATION_ERROR', 'Invalid business_id', 400);
    query = query.eq('business_id', businessId);
  } else if (listingId) {
    if (!isUuid(listingId)) return fail('VALIDATION_ERROR', 'Invalid listing_id', 400);
    query = query.eq('listing_id', listingId);
  } else {
    return fail(
      'VALIDATION_ERROR',
      'Provide id, business_id, or listing_id query parameter',
      400,
    );
  }

  const { data, error } = await query.select('id');
  if (error) return mapSupabaseError(error);
  return ok({ deleted: true, count: (data ?? []).length });
}
