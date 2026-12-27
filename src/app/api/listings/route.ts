import {
  fail,
  isUuid,
  mapSupabaseError,
  ok,
  parseJsonBody,
  requireAuth,
  requireRole,
} from '@/lib/api/response';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import type { FoodListing } from '@/lib/supabase/types';
import { listingCreateSchema } from '@/lib/validation/schemas';

export async function GET(request: Request) {
  try {
    const supabase = await createSupabaseServerClient(request);
    const { searchParams } = new URL(request.url);
    const businessId = searchParams.get('business_id');
    const category = searchParams.get('category')?.trim();
    const status = searchParams.get('status')?.trim();
    const mine = searchParams.get('mine') === 'true';

    if (businessId && !isUuid(businessId)) {
      return fail('VALIDATION_ERROR', 'Invalid business_id', 400);
    }

    let query = supabase
      .from('food_listings')
      .select('*, businesses(id, name, category, address, latitude, longitude, logo_url, verification_status)')
      .order('created_at', { ascending: false });

    if (businessId) query = query.eq('business_id', businessId);
    if (category) query = query.ilike('category', category);
    if (status) query = query.eq('status', status);

    if (mine) {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return fail('UNAUTHORIZED', 'Authentication required', 401);

      const { data: myBusinesses, error: bizError } = await supabase
        .from('businesses')
        .select('id')
        .eq('owner_id', user.id);
      if (bizError) return mapSupabaseError(bizError);

      const ids = (myBusinesses ?? []).map((b) => b.id);
      if (ids.length === 0) return ok([]);
      query = query.in('business_id', ids);
    }

    const { data, error } = await query.returns<FoodListing[]>();
    if (error) return mapSupabaseError(error);
    return ok(data ?? []);
  } catch (err) {
    return fail(
      'CONFIG_ERROR',
      err instanceof Error ? err.message : 'Supabase is not configured',
      500,
    );
  }
}

export async function POST(request: Request) {
  const auth = await requireAuth(request);
  if (auth.error) return auth.error;

  const roleError = requireRole(auth.context, 'vendor');
  if (roleError) return roleError;

  const bodyResult = await parseJsonBody(request);
  if (bodyResult.error) return bodyResult.error;

  const parsed = listingCreateSchema.safeParse(bodyResult.data);
  if (!parsed.success) {
    return fail(
      'VALIDATION_ERROR',
      'Invalid listing payload',
      400,
      parsed.error.flatten(),
    );
  }

  // Server-side business ownership check
  const { data: business, error: bizError } = await auth.context.supabase
    .from('businesses')
    .select('id')
    .eq('id', parsed.data.business_id)
    .eq('owner_id', auth.context.user.id)
    .maybeSingle();

  if (bizError) return mapSupabaseError(bizError);
  if (!business) {
    return fail('FORBIDDEN', 'You do not own this business', 403);
  }

  const { data, error } = await auth.context.supabase
    .from('food_listings')
    .insert({
      ...parsed.data,
      quantity_available: parsed.data.quantity_total,
    })
    .select('*')
    .single<FoodListing>();

  if (error) return mapSupabaseError(error);
  return ok(data, 201);
}
