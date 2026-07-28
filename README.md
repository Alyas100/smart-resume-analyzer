This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Gemini Setup

Create a `.env.local` file with your Gemini key before running the analyzer:

```bash
GEMINI_API_KEY=your_api_key_here
# optional
GEMINI_MODEL=gemini-2.5-flash

NEXT_PUBLIC_SUPABASE_URL=your_supabase_project_url
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=your_supabase_publishable_key
NEXT_PUBLIC_SITE_URL=http://localhost:3000
```

`NEXT_PUBLIC_SITE_URL` should match your deployed URL (for example `https://your-app.vercel.app`). If unset in production, the app derives the URL from request headers, but you must still add `{SITE_URL}/auth/callback` to **Supabase → Authentication → URL Configuration → Redirect URLs**.

## Supabase History Setup

The app stores analysis history in Supabase through `app/api/history/route.ts`.

1. Open Supabase SQL editor.
2. Run the SQL from `supabase/schema.sql`.
3. Ensure Google sign-in is configured so users have authenticated sessions.

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

The analysis endpoint lives at `app/api/analyze/route.ts` and uses the Gemini REST API only.

Uploaded resumes can be pasted as text or provided as PDF files in the UI.

The app supports one-click export of the current report as JSON or TXT.

Analysis history is persisted in Supabase per authenticated user account.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
