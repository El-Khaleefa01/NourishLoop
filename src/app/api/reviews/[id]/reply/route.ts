import {
  fail,
  isUuid,
  mapSupabaseError,
  ok,
  parseJsonBody,
  requireAuth,
  requireRole,
} from '@/lib/api/response';
import type { Review } from '@/lib/supabase/types';
import { reviewReplySchema } from '@/lib/validation/schemas';

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  if (!isUuid(id)) return fail('VALIDATION_ERROR', 'Invalid review ID', 400);

  const auth = await requireAuth(request);
  if (auth.error) return auth.error;

  const roleError = requireRole(auth.context, 'vendor');
  if (roleError) return roleError;

  const bodyResult = await parseJsonBody(request);
  if (bodyResult.error) return bodyResult.error;

  const parsed = reviewReplySchema.safeParse(bodyResult.data);
  if (!parsed.success) {
    return fail(
      'VALIDATION_ERROR',
      'Invalid review reply payload',
      400,
      parsed.error.flatten(),
    );
  }

  const { data, error } = await auth.context.supabase.rpc('reply_to_review', {
    p_review_id: id,
    p_reply: parsed.data.reply,
  });

  if (error) return mapSupabaseError(error);
  return ok(data as Review);
}
