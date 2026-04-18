import Link from "next/link";

export default function AuthCodeErrorPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-4 text-foreground">
      <section className="w-full max-w-md rounded-4xl border border-white/50 bg-white/80 p-8 text-center shadow-[0_30px_120px_rgba(15,23,42,0.14)] backdrop-blur-xl">
        <p className="text-xs font-semibold uppercase tracking-[0.26em] text-(--accent-ink)">
          Sign-in error
        </p>
        <h1 className="mt-3 text-2xl font-semibold tracking-tight text-slate-950">
          Google sign-in could not be completed
        </h1>
        <p className="mt-3 text-sm leading-6 text-slate-600">
          The authentication callback did not return a valid session code.
          Please try signing in again.
        </p>
        <Link
          href="/sign-in"
          className="mt-6 inline-flex items-center justify-center rounded-full bg-(--accent-ink) px-5 py-3 text-sm font-semibold text-white transition hover:opacity-90"
        >
          Back to sign in
        </Link>
      </section>
    </main>
  );
}
