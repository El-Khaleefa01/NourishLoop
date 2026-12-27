import {
  fail,
  isUuid,
  mapSupabaseError,
  ok,
  requireAuth,
  requireRole,
} from '@/lib/api/response';
import type { FoodListing } from '@/lib/supabase/types';

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  if (!isUuid(id)) return fail('VALIDATION_ERROR', 'Invalid listing ID', 400);

  const auth = await requireAuth(request);
  if (auth.error) return auth.error;

  const roleError = requireRole(auth.context, 'vendor');
  if (roleError) return roleError;

  const { data: existing, error: fetchError } = await auth.context.supabase
    .from('food_listings')
    .select('id, status, businesses!inner(owner_id)')
    .eq('id', id)
    .eq('businesses.owner_id', auth.context.user.id)
    .maybeSingle();

  if (fetchError) return mapSupabaseError(fetchError);
  if (!existing) {
    return fail('NOT_FOUND', 'Listing not found or unauthorized', 404);
  }

  if (existing.status === 'expired' || existing.status === 'removed') {
    return fail(
      'CONFLICT',
      `Cannot pause a listing with status '${existing.status}'`,
      409,
    );
  }

  const { data, error } = await auth.context.supabase
    .from('food_listings')
    .update({ status: 'paused' })
    .eq('id', id)
    .select('*')
    .single<FoodListing>();

  if (error) return mapSupabaseError(error);
  return ok(data);
}
