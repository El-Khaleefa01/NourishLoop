import {
  fail,
  mapSupabaseError,
  ok,
  parseJsonBody,
  requireAuth,
} from '@/lib/api/response';
import type { Profile } from '@/lib/supabase/types';
import { profileUpdateSchema } from '@/lib/validation/schemas';

export async function GET(request: Request) {
  const auth = await requireAuth(request);
  if (auth.error) return auth.error;

  return ok(auth.context.profile);
}

export async function PATCH(request: Request) {
  const auth = await requireAuth(request);
  if (auth.error) return auth.error;

  const bodyResult = await parseJsonBody(request);
  if (bodyResult.error) return bodyResult.error;

  const parsed = profileUpdateSchema.safeParse(bodyResult.data);
  if (!parsed.success) {
    return fail(
      'VALIDATION_ERROR',
      'Invalid profile update payload',
      400,
      parsed.error.flatten(),
    );
  }

  const { data, error } = await auth.context.supabase
    .from('profiles')
    .update(parsed.data)
    .eq('id', auth.context.user.id)
    .select('*')
    .single<Profile>();

  if (error) return mapSupabaseError(error);
  return ok(data);
}
