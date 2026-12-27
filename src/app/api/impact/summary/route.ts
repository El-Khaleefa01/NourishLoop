import { fail, mapSupabaseError, ok } from '@/lib/api/response';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import type { ImpactSummary } from '@/lib/supabase/types';

export async function GET(request: Request) {
  try {
    const supabase = await createSupabaseServerClient(request);
    const { data, error } = await supabase
      .rpc('get_impact_summary')
      .single<ImpactSummary>();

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
