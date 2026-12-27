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
import { listingUpdateSchema } from '@/lib/validation/schemas';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  if (!isUuid(id)) return fail('VALIDATION_ERROR', 'Invalid listing ID', 400);

  try {
    const supabase = await createSupabaseServerClient(request);
    const { data, error } = await supabase
      .from('food_listings')
      .select('*, businesses(id, name, category, address, latitude, longitude, logo_url, phone, opening_hours, verification_status)')
      .eq('id', id)
      .single<FoodListing>();

    if (error) return mapSupabaseError(error);
    return ok(data);
  } catch (err) {
    return fail(
      'CONFIG_ERROR',
      err instanceof Error ? err.message : 'Supabase is not configured',
      500,
    );
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  if (!isUuid(id)) return fail('VALIDATION_ERROR', 'Invalid listing ID', 400);

  const auth = await requireAuth(request);
  if (auth.error) return auth.error;

  const roleError = requireRole(auth.context, 'vendor');
  if (roleError) return roleError;

  const bodyResult = await parseJsonBody(request);
  if (bodyResult.error) return bodyResult.error;

  const parsed = listingUpdateSchema.safeParse(bodyResult.data);
  if (!parsed.success) {
    return fail(
      'VALIDATION_ERROR',
      'Invalid listing update payload',
      400,
      parsed.error.flatten(),
    );
  }

  // Verify ownership through parent business
  const { data: existing, error: fetchError } = await auth.context.supabase
    .from('food_listings')
    .select('id, business_id, businesses!inner(owner_id)')
    .eq('id', id)
    .eq('businesses.owner_id', auth.context.user.id)
    .maybeSingle();

  if (fetchError) return mapSupabaseError(fetchError);
  if (!existing) {
    return fail('NOT_FOUND', 'Listing not found or unauthorized', 404);
  }

  const { data, error } = await auth.context.supabase
    .from('food_listings')
    .update(parsed.data)
    .eq('id', id)
    .select('*')
    .single<FoodListing>();

  if (error) return mapSupabaseError(error);
  return ok(data);
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  if (!isUuid(id)) return fail('VALIDATION_ERROR', 'Invalid listing ID', 400);

  const auth = await requireAuth(request);
  if (auth.error) return auth.error;

  const roleError = requireRole(auth.context, 'vendor');
  if (roleError) return roleError;

  const { data, error } = await auth.context.supabase
    .from('food_listings')
    .delete()
    .eq('id', id)
    .select('id')
    .single<{ id: string }>();

  if (error) return mapSupabaseError(error);
  return ok({ deleted: true, id: data.id });
}
