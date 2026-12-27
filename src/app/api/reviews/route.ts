import {
  fail,
  mapSupabaseError,
  ok,
  parseJsonBody,
  requireAuth,
  requireRole,
} from '@/lib/api/response';
import type { Review } from '@/lib/supabase/types';
import { reviewCreateSchema } from '@/lib/validation/schemas';

export async function POST(request: Request) {
  const auth = await requireAuth(request);
  if (auth.error) return auth.error;

  const roleError = requireRole(auth.context, 'consumer');
  if (roleError) return roleError;

  const bodyResult = await parseJsonBody(request);
  if (bodyResult.error) return bodyResult.error;

  const parsed = reviewCreateSchema.safeParse(bodyResult.data);
  if (!parsed.success) {
    return fail(
      'VALIDATION_ERROR',
      'Invalid review payload',
      400,
      parsed.error.flatten(),
    );
  }

  const { data, error } = await auth.context.supabase
    .from('reviews')
    .insert({
      consumer_id: auth.context.user.id,
      business_id: parsed.data.business_id,
      reservation_id: parsed.data.reservation_id,
      rating: parsed.data.rating,
      body: parsed.data.body ?? null,
    })
    .select('*')
    .single<Review>();

  if (error) return mapSupabaseError(error);
  return ok(data, 201);
}
