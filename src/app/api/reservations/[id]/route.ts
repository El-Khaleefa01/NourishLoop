import { fail, isUuid, mapSupabaseError, ok, requireAuth } from '@/lib/api/response';
import type { Reservation } from '@/lib/supabase/types';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  if (!isUuid(id)) return fail('VALIDATION_ERROR', 'Invalid reservation ID', 400);

  const auth = await requireAuth(request);
  if (auth.error) return auth.error;

  const { data, error } = await auth.context.supabase
    .from('reservations')
    .select(
      '*, food_listings(id, title, category, unit, offer_price, is_free, pickup_start, pickup_end, business_id, businesses(id, name, address, latitude, longitude, phone))',
    )
    .eq('id', id)
    .single<Reservation>();

  if (error) return mapSupabaseError(error);
  return ok(data);
}
