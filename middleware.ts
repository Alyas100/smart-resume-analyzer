import { type NextRequest } from "next/server";

import {
  redirectWithSessionCookies,
  updateSession,
} from "@/utils/supabase/middleware";

export async function middleware(request: NextRequest) {
  const { supabaseResponse, user } = await updateSession(request);

  const { pathname, search } = request.nextUrl;
  const isAuthPage = pathname === "/sign-in" || pathname.startsWith("/auth/");
  const isApiRoute = pathname.startsWith("/api/");

  if (!user && !isAuthPage && !isApiRoute) {
    const redirectUrl = request.nextUrl.clone();
    redirectUrl.pathname = "/sign-in";
    redirectUrl.search = "";

    if (pathname !== "/") {
      redirectUrl.searchParams.set("next", `${pathname}${search}`);
    }

    return redirectWithSessionCookies(redirectUrl, supabaseResponse);
  }

  if (user && pathname === "/sign-in") {
    const next = request.nextUrl.searchParams.get("next");
    const redirectPath = next?.startsWith("/") ? next : "/";
    const redirectUrl = request.nextUrl.clone();
    redirectUrl.pathname = redirectPath;
    redirectUrl.search = "";

    return redirectWithSessionCookies(redirectUrl, supabaseResponse);
  }

  return supabaseResponse;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
