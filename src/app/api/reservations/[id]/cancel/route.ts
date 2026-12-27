import {
  fail,
  isUuid,
  mapSupabaseError,
  ok,
  requireAuth,
  requireRole,
} from '@/lib/api/response';
import type { Reservation } from '@/lib/supabase/types';

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  if (!isUuid(id)) return fail('VALIDATION_ERROR', 'Invalid reservation ID', 400);

  const auth = await requireAuth(request);
  if (auth.error) return auth.error;

  const roleError = requireRole(auth.context, 'consumer');
  if (roleError) return roleError;

  const { data, error } = await auth.context.supabase.rpc(
    'cancel_reservation',
    { p_reservation_id: id },
  );

  if (error) return mapSupabaseError(error);
  return ok(data as Reservation);
}
