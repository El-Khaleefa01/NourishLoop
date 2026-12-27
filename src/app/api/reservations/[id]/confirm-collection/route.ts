import {
  fail,
  isUuid,
  mapSupabaseError,
  ok,
  parseJsonBody,
  requireAuth,
  requireRole,
} from '@/lib/api/response';
import type { Reservation } from '@/lib/supabase/types';
import { confirmCollectionSchema } from '@/lib/validation/schemas';

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  if (!isUuid(id)) return fail('VALIDATION_ERROR', 'Invalid reservation ID', 400);

  const auth = await requireAuth(request);
  if (auth.error) return auth.error;

  const roleError = requireRole(auth.context, 'vendor');
  if (roleError) return roleError;

  const bodyResult = await parseJsonBody(request);
  if (bodyResult.error) return bodyResult.error;

  const parsed = confirmCollectionSchema.safeParse(bodyResult.data);
  if (!parsed.success) {
    return fail(
      'VALIDATION_ERROR',
      'Invalid collection verification payload',
      400,
      parsed.error.flatten(),
    );
  }

  const { data, error } = await auth.context.supabase.rpc(
    'confirm_collection',
    {
      p_reservation_id: id,
      p_code: parsed.data.code,
    },
  );

  if (error) return mapSupabaseError(error);
  return ok(data as Reservation);
}
