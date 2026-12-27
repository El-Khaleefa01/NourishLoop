import {
  fail,
  mapSupabaseError,
  ok,
  parseJsonBody,
  requireAuth,
  requireRole,
} from '@/lib/api/response';
import type { Reservation } from '@/lib/supabase/types';
import { reservationCreateSchema } from '@/lib/validation/schemas';

export async function GET(request: Request) {
  const auth = await requireAuth(request);
  if (auth.error) return auth.error;

  const { searchParams } = new URL(request.url);
  const status = searchParams.get('status')?.trim();

  let query = auth.context.supabase
    .from('reservations')
    .select(
      '*, food_listings(id, title, category, unit, offer_price, is_free, pickup_start, pickup_end, business_id, businesses(id, name, address, latitude, longitude))',
    )
    .order('reserved_at', { ascending: false });

  if (status) {
    query = query.eq('status', status);
  }

  const { data, error } = await query.returns<Reservation[]>();
  if (error) return mapSupabaseError(error);
  return ok(data ?? []);
}

export async function POST(request: Request) {
  const auth = await requireAuth(request);
  if (auth.error) return auth.error;

  const roleError = requireRole(auth.context, 'consumer');
  if (roleError) return roleError;

  const bodyResult = await parseJsonBody(request);
  if (bodyResult.error) return bodyResult.error;

  const parsed = reservationCreateSchema.safeParse(bodyResult.data);
  if (!parsed.success) {
    return fail(
      'VALIDATION_ERROR',
      'Invalid reservation payload',
      400,
      parsed.error.flatten(),
    );
  }

  const { data, error } = await auth.context.supabase.rpc('reserve_listing', {
    p_listing_id: parsed.data.listing_id,
    p_quantity: parsed.data.quantity,
  });

  if (error) return mapSupabaseError(error);
  return ok(data as Reservation, 201);
}
