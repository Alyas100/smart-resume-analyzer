"use client";

import Link from "next/link";
import { useState } from "react";

import { createClient } from "@/utils/supabase/client";

export default function SignInPage() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleGoogleSignIn() {
    setLoading(true);
    setError(null);

    try {
      const supabase = createClient();
      const next = new URLSearchParams(window.location.search).get("next") ?? "/";
      const redirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`;

      const { data, error: signInError } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo,
        },
      });

      if (signInError) {
        throw signInError;
      }

      if (!data.url) {
        throw new Error("Unable to start Google sign-in.");
      }

      window.location.href = data.url;
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Unable to start Google sign-in.",
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-background px-4 py-8 text-foreground">
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -left-32 top-12 h-72 w-72 rounded-full bg-(--accent-soft) blur-3xl" />
        <div className="absolute -right-24 bottom-4 h-64 w-64 rounded-full bg-(--accent-warm) blur-3xl" />
      </div>

      <section className="relative w-full max-w-md rounded-4xl border border-white/50 bg-white/80 p-6 shadow-[0_30px_120px_rgba(15,23,42,0.14)] backdrop-blur-xl sm:p-8">
        <p className="text-xs font-semibold uppercase tracking-[0.26em] text-(--accent-ink)">
          Career Intel
        </p>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight text-slate-950">
          Sign in
        </h1>
        <p className="mt-2 text-sm leading-6 text-slate-600">
          Continue with Google to save your analysis history to your account.
        </p>

        <button
          type="button"
          onClick={() => {
            void handleGoogleSignIn();
          }}
          disabled={loading}
          className="mt-6 inline-flex w-full items-center justify-center gap-3 rounded-2xl border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-800 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-70"
        >
          <span
            aria-hidden="true"
            className="inline-flex h-5 w-5 items-center justify-center rounded-full border border-slate-300 bg-white text-xs font-bold"
          >
            G
          </span>
          {loading ? "Connecting..." : "Continue with Google"}
        </button>

        {error ? (
          <p className="mt-3 text-sm text-rose-700">{error}</p>
        ) : (
          <p className="mt-3 text-xs text-slate-500">
            Sign-in is handled through Supabase and Google OAuth.
          </p>
        )}

        <Link
          href="/"
          className="mt-6 inline-flex items-center text-sm font-medium text-(--accent-ink) underline-offset-4 transition hover:underline"
        >
          Back to analyzer
        </Link>
      </section>
    </main>
  );
}
