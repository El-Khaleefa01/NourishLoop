import { fail, isUuid, mapSupabaseError, ok } from '@/lib/api/response';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import type { BusinessImpact } from '@/lib/supabase/types';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  if (!isUuid(id)) return fail('VALIDATION_ERROR', 'Invalid business ID', 400);

  try {
    const supabase = await createSupabaseServerClient(request);
    const { data, error } = await supabase
      .rpc('get_business_impact', { p_business_id: id })
      .single<BusinessImpact>();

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
