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
import type { Business } from '@/lib/supabase/types';
import { businessUpdateSchema } from '@/lib/validation/schemas';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  if (!isUuid(id)) return fail('VALIDATION_ERROR', 'Invalid business ID', 400);

  try {
    const supabase = await createSupabaseServerClient(request);
    const { data, error } = await supabase
      .from('businesses')
      .select('*')
      .eq('id', id)
      .single<Business>();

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
  if (!isUuid(id)) return fail('VALIDATION_ERROR', 'Invalid business ID', 400);

  const auth = await requireAuth(request);
  if (auth.error) return auth.error;

  const roleError = requireRole(auth.context, 'vendor');
  if (roleError) return roleError;

  const bodyResult = await parseJsonBody(request);
  if (bodyResult.error) return bodyResult.error;

  const parsed = businessUpdateSchema.safeParse(bodyResult.data);
  if (!parsed.success) {
    return fail(
      'VALIDATION_ERROR',
      'Invalid business update payload',
      400,
      parsed.error.flatten(),
    );
  }

  const { data, error } = await auth.context.supabase
    .from('businesses')
    .update(parsed.data)
    .eq('id', id)
    .eq('owner_id', auth.context.user.id)
    .select('*')
    .single<Business>();

  if (error) return mapSupabaseError(error);
  return ok(data);
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  if (!isUuid(id)) return fail('VALIDATION_ERROR', 'Invalid business ID', 400);

  const auth = await requireAuth(request);
  if (auth.error) return auth.error;

  const roleError = requireRole(auth.context, 'vendor');
  if (roleError) return roleError;

  const { data, error } = await auth.context.supabase
    .from('businesses')
    .delete()
    .eq('id', id)
    .eq('owner_id', auth.context.user.id)
    .select('id')
    .single<{ id: string }>();

  if (error) return mapSupabaseError(error);
  return ok({ deleted: true, id: data.id });
}
