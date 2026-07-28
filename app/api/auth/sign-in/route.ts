import { NextResponse } from "next/server";

import { createClient } from "@/utils/supabase/server";
import { getSiteUrl } from "@/utils/site-url";
import { cookies } from "next/headers";

export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as { next?: string };
  const next =
    typeof body.next === "string" && body.next.startsWith("/")
      ? body.next
      : "/";

  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: `${getSiteUrl(request)}/auth/callback?next=${encodeURIComponent(next)}`,
    },
  });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ url: data.url });
}
