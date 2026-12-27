import { fail, isUuid, mapSupabaseError, ok } from '@/lib/api/response';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import type { Review } from '@/lib/supabase/types';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  if (!isUuid(id)) return fail('VALIDATION_ERROR', 'Invalid business ID', 400);

  try {
    const supabase = await createSupabaseServerClient(request);
    const { data, error } = await supabase
      .from('reviews')
      .select('*, profiles(display_name, avatar_url)')
      .eq('business_id', id)
      .order('created_at', { ascending: false })
      .returns<Review[]>();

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
