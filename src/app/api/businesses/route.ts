import {
  fail,
  mapSupabaseError,
  ok,
  parseJsonBody,
  requireAuth,
  requireRole,
} from '@/lib/api/response';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import type { Business } from '@/lib/supabase/types';
import { businessCreateSchema } from '@/lib/validation/schemas';

export async function GET(request: Request) {
  try {
    const supabase = await createSupabaseServerClient(request);
    const { searchParams } = new URL(request.url);
    const category = searchParams.get('category')?.trim();
    const ownerOnly = searchParams.get('mine') === 'true';

    let query = supabase
      .from('businesses')
      .select('*')
      .order('created_at', { ascending: false });

    if (category) {
      query = query.ilike('category', category);
    }

    if (ownerOnly) {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        return fail('UNAUTHORIZED', 'Authentication required', 401);
      }
      query = query.eq('owner_id', user.id);
    }

    const { data, error } = await query.returns<Business[]>();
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

  const parsed = businessCreateSchema.safeParse(bodyResult.data);
  if (!parsed.success) {
    return fail(
      'VALIDATION_ERROR',
      'Invalid business payload',
      400,
      parsed.error.flatten(),
    );
  }

  const { data, error } = await auth.context.supabase
    .from('businesses')
    .insert({
      ...parsed.data,
      owner_id: auth.context.user.id,
    })
    .select('*')
    .single<Business>();

  if (error) return mapSupabaseError(error);
  return ok(data, 201);
}
