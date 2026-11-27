// Runs before every page: keeps the Supabase session fresh and sends
// signed-out visitors to /login. (Next.js 16 calls this file "proxy"; it was "middleware".)
import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { isSupabaseConfigured, SUPABASE_KEY, SUPABASE_URL } from "@/lib/config";

export async function proxy(request: NextRequest) {
  if (!isSupabaseConfigured) return NextResponse.next(); // demo mode

  let response = NextResponse.next({ request });
  const supabase = createServerClient(SUPABASE_URL, SUPABASE_KEY, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (list) => {
        list.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        list.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });

  // Checks the login by its signature, here on the server, instead of asking Supabase on
  // every request. The signing keys are fetched once and kept; a token that has run out is
  // still renewed with Supabase, which is also when a login ended elsewhere stops working.
  // (A project with a shared signing secret has no public keys, and is asked as before.)
  const { data } = await supabase.auth.getClaims();
  const user = data?.claims;

  const { pathname } = request.nextUrl;
  const isPublic = pathname.startsWith("/login") || pathname.startsWith("/auth");
  if (!user && !isPublic) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = "";
    return NextResponse.redirect(url);
  }
  return response;
}

// Icons and the manifest are fetched by the browser and the phone without a login.
export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icon|apple-icon|manifest\\.webmanifest|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)"],
};
