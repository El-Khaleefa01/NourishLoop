import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";

export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");

  if (!code) {
    return NextResponse.redirect(new URL("/auth?error=confirmation", origin));
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !key) {
    return NextResponse.redirect(new URL("/auth?error=configuration", origin));
  }

  // Always redirect to a known internal destination. Never trust a caller-provided
  // "next" URL here; email links can be forwarded or modified.
  const response = NextResponse.redirect(new URL("/discover", origin));
  type CookieWrite = {
    name: string;
    value: string;
    options?: Parameters<typeof response.cookies.set>[2];
  };

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (cookies: CookieWrite[]) => {
        cookies.forEach(({ name, value, options }) => {
          response.cookies.set(name, value, options);
        });
      },
    },
  });

  const { data, error } = await supabase.auth.exchangeCodeForSession(code);

  if (error || !data.user) {
    return NextResponse.redirect(new URL("/auth?error=confirmation", origin));
  }

  // The database profile is authoritative for role routing. Do not use editable
  // user metadata to decide which protected experience a signed-in user receives.
  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", data.user.id)
    .maybeSingle();

  if (profileError) {
    response.headers.set("location", new URL("/auth?error=profile", origin).toString());
    return response;
  }

  const destination =
    profile?.role === "vendor" ? "/onboarding/food-partner" : "/discover";

  response.headers.set("location", new URL(destination, origin).toString());
  return response;
}
