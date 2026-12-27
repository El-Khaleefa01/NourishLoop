import { NextResponse } from 'next/server';
import type { SupabaseClient, User } from '@supabase/supabase-js';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import type { AccountRole, Profile } from '@/lib/supabase/types';

export interface ApiErrorPayload {
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}

export function ok<T>(data: T, status = 200) {
  return NextResponse.json({ data }, { status });
}

export function fail(
  code: string,
  message: string,
  status = 400,
  details?: unknown,
) {
  const body: ApiErrorPayload = {
    error: details === undefined ? { code, message } : { code, message, details },
  };
  return NextResponse.json(body, { status });
}

interface PostgresLikeError {
  code?: string;
  message?: string;
  details?: string;
}

/**
 * Maps Supabase/PostgreSQL errors into safe, consistent HTTP responses.
 */
export function mapSupabaseError(error: unknown) {
  const err = (error ?? {}) as PostgresLikeError;
  const code = err.code ?? '';
  const message = err.message ?? 'Unexpected database error';
  const lower = message.toLowerCase();

  if (code === '28000' || lower.includes('authentication required')) {
    return fail('UNAUTHORIZED', 'Authentication required', 401);
  }
  if (
    code === '42501' ||
    lower.includes('row-level security') ||
    lower.includes('only consumer accounts') ||
    lower.includes('cannot reserve their own') ||
    lower.includes('unauthorized')
  ) {
    return fail('FORBIDDEN', message, 403);
  }
  if (code === 'P0002' || code === 'PGRST116' || lower.includes('not found')) {
    return fail('NOT_FOUND', message, 404);
  }
  if (
    code === '23505' ||
    lower.includes('insufficient quantity') ||
    lower.includes('cannot be cancelled') ||
    lower.includes('not available') ||
    lower.includes('not eligible') ||
    lower.includes('expired') ||
    lower.includes('collection window') ||
    lower.includes('cannot be relisted')
  ) {
    return fail('CONFLICT', message, 409);
  }
  if (code === '23514' || code === '22P02' || code === '23502' || code === '23503') {
    return fail('VALIDATION_ERROR', message, 400);
  }

  return fail('INTERNAL_ERROR', message, 500);
}

export interface AuthContext {
  supabase: SupabaseClient;
  user: User;
  profile: Profile;
}

export async function requireAuth(
  request: Request,
): Promise<{ context: AuthContext; error?: never } | { context?: never; error: NextResponse }> {
  let supabase: SupabaseClient;
  try {
    supabase = await createSupabaseServerClient(request);
  } catch (err) {
    return {
      error: fail(
        'CONFIG_ERROR',
        err instanceof Error ? err.message : 'Supabase is not configured',
        500,
      ),
    };
  }

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { error: fail('UNAUTHORIZED', 'Authentication required', 401) };
  }

  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .single<Profile>();

  if (profileError || !profile) {
    return {
      error: fail('PROFILE_NOT_FOUND', 'User profile not found', 404),
    };
  }

  return { context: { supabase, user, profile } };
}

export function requireRole(
  context: AuthContext,
  role: AccountRole,
): NextResponse | null {
  if (context.profile.role !== role) {
    return fail(
      'FORBIDDEN',
      `This operation requires a ${role} account`,
      403,
    );
  }
  return null;
}

export async function parseJsonBody(
  request: Request,
): Promise<{ data: unknown; error?: never } | { data?: never; error: NextResponse }> {
  try {
    const data = await request.json();
    return { data };
  } catch {
    return { error: fail('INVALID_JSON', 'Request body must be valid JSON', 400) };
  }
}

export function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    value,
  );
}
