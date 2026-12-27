import { fail, mapSupabaseError, ok } from '@/lib/api/response';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import type { DiscoveredListing } from '@/lib/supabase/types';
import { discoverQuerySchema } from '@/lib/validation/schemas';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const rawQuery = Object.fromEntries(searchParams.entries());

  const parsed = discoverQuerySchema.safeParse(rawQuery);
  if (!parsed.success) {
    return fail(
      'VALIDATION_ERROR',
      'Invalid discovery query parameters',
      400,
      parsed.error.flatten(),
    );
  }

  try {
    const supabase = await createSupabaseServerClient(request);
    const { data, error } = await supabase.rpc('discover_listings', {
      p_lat: parsed.data.lat ?? null,
      p_lng: parsed.data.lng ?? null,
      p_radius_km: parsed.data.radius,
      p_category: parsed.data.category ?? null,
      p_free_only: parsed.data.free_only,
      p_sort: parsed.data.sort,
      p_search: parsed.data.q ?? null,
      p_limit: parsed.data.limit,
      p_offset: parsed.data.offset,
    });

    if (error) return mapSupabaseError(error);
    return ok((data ?? []) as DiscoveredListing[]);
  } catch (err) {
    return fail(
      'CONFIG_ERROR',
      err instanceof Error ? err.message : 'Supabase is not configured',
      500,
    );
  }
}
