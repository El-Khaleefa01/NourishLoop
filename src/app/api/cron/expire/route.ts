import { fail, mapSupabaseError, ok } from '@/lib/api/response';
import { createSupabaseServiceClient } from '@/lib/supabase/server';

export async function POST(request: Request) {
  const cronSecret = process.env.CRON_SECRET;
  const authHeader = request.headers.get('authorization');

  if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
    return fail('UNAUTHORIZED', 'Invalid or missing cron secret', 401);
  }

  try {
    const supabase = createSupabaseServiceClient();
    const { data, error } = await supabase.rpc('expire_stale_records');
    if (error) return mapSupabaseError(error);
    return ok(data);
  } catch (err) {
    return fail(
      'CONFIG_ERROR',
      err instanceof Error ? err.message : 'Supabase service client not configured',
      500,
    );
  }
}
