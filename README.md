# GhostBoard

Anonymous message board (Next.js App Router + Prisma + PostgreSQL). Messages expire 24 hours after posting.

## Messages & cleanup

- Expired posts are **hidden from the feed** (`GET /api/messages` returns only rows with `expiresAt` in the future).
- On each feed load, **opportunistic cleanup** deletes rows whose `expiresAt` is already past. If cleanup fails, the API **logs a warning** and still returns the live feed.
- In **production**, this can later be replaced or supplemented with a **cron** or background job so deletes are not tied only to read traffic.

## Deployment

This app relies on **Next.js API Routes** and a **server-side database** via Prisma, so **[GitHub Pages](https://pages.github.com/) is not suitable** for the full GhostBoard demo (Pages is static hosting only).

**[Vercel](https://vercel.com/)** (or similar full-stack hosts) is a good fit for a quick demo deployment with API support.

**Postgres is required.** Early local development may have used SQLite (`file:…`) for convenience; that **does not work** for durable writes on Vercel serverless (you will see errors such as *Unable to open the database file*). Use a **hosted PostgreSQL** database for every deployed environment.

Optional: set **`NEXT_PUBLIC_SITE_URL`** (e.g. `https://your-app.vercel.app`) so Open Graph URLs resolve correctly in production crawlers.

### Environment variables

Set **`DATABASE_URL`** in Vercel (**Production**, **Preview**, and **Development** as needed) to your provider’s connection string (usually with `?sslmode=require` or equivalent).

Example shape (replace with real credentials from [Neon](https://neon.tech/), [Supabase](https://supabase.com/), [Vercel Postgres](https://vercel.com/docs/storage/vercel-postgres), etc.):

```bash
DATABASE_URL="postgresql://USER:PASSWORD@HOST:PORT/DATABASE?sslmode=require"
```

### Database setup before production use

1. Point **`DATABASE_URL`** at a Postgres instance (local Docker, Neon, Supabase, etc.).
2. Apply the schema:
   - **Migrations (recommended):** `npx prisma migrate dev` locally, then in CI/Vercel build use `npx prisma migrate deploy` (run after `prisma generate` and before or as part of your deploy pipeline).
   - **Without migration history:** `npx prisma db push` against that database once.

Until the schema exists on the target database, API calls that touch Prisma will fail.

## Development

```bash
npm install
# Set DATABASE_URL to Postgres (see .env.example), then:
npx prisma migrate dev
# or: npx prisma db push
npm run dev
```
