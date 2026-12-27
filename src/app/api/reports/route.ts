import {
  fail,
  mapSupabaseError,
  ok,
  parseJsonBody,
  requireAuth,
} from '@/lib/api/response';
import type { Report } from '@/lib/supabase/types';
import { reportCreateSchema } from '@/lib/validation/schemas';

export async function GET(request: Request) {
  const auth = await requireAuth(request);
  if (auth.error) return auth.error;

  const { data, error } = await auth.context.supabase
    .from('reports')
    .select('*')
    .eq('reporter_id', auth.context.user.id)
    .order('created_at', { ascending: false })
    .returns<Report[]>();

  if (error) return mapSupabaseError(error);
  return ok(data ?? []);
}

export async function POST(request: Request) {
  const auth = await requireAuth(request);
  if (auth.error) return auth.error;

  const bodyResult = await parseJsonBody(request);
  if (bodyResult.error) return bodyResult.error;

  const parsed = reportCreateSchema.safeParse(bodyResult.data);
  if (!parsed.success) {
    return fail(
      'VALIDATION_ERROR',
      'Invalid report payload',
      400,
      parsed.error.flatten(),
    );
  }

  const { data, error } = await auth.context.supabase
    .from('reports')
    .insert({
      reporter_id: auth.context.user.id,
      target_type: parsed.data.target_type,
      target_id: parsed.data.target_id,
      reason: parsed.data.reason,
    })
    .select('*')
    .single<Report>();

  if (error) return mapSupabaseError(error);
  return ok(data, 201);
}
