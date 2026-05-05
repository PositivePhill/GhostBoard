# GhostBoard

Anonymous message board (Next.js App Router + Prisma + SQLite). Messages expire 24 hours after posting.

## Messages & cleanup

- Expired posts are **hidden from the feed** (`GET /api/messages` returns only rows with `expiresAt` in the future).
- On each feed load, **opportunistic cleanup** deletes rows whose `expiresAt` is already past. If cleanup fails, the API **logs a warning** and still returns the live feed.
- In **production**, this can later be replaced or supplemented with a **cron** or background job so deletes are not tied only to read traffic.

## Deployment

This app relies on **Next.js API Routes** and a **server-side database** via Prisma, so **[GitHub Pages](https://pages.github.com/) is not suitable** for the full GhostBoard demo (Pages is static hosting only).

**[Vercel](https://vercel.com/)** (or similar full-stack hosts) is a good fit for a quick demo deployment with API support.

SQLite is convenient for **local development**, but for **persistent production** data you should point Prisma at a **hosted Postgres** (or comparable) database rather than ephemeral serverless filesystem storage.

Optional: set **`NEXT_PUBLIC_SITE_URL`** (e.g. `https://your-app.vercel.app`) so Open Graph URLs resolve correctly in production crawlers.

### Environment variables

**Local development**

```bash
DATABASE_URL="file:./prisma/dev.db"
```

**Vercel quick fix**

Set **`DATABASE_URL`** in the Vercel project **Environment Variables** (all relevant environments: Production, Preview, Development as needed).

Temporary value (matches local SQLite file path; use only for a quick smoke test):

```bash
DATABASE_URL=file:./prisma/dev.db
```

**Important:** SQLite file storage is **not** recommended for durable production writes on Vercel serverless. For real use, migrate to a hosted database such as [Neon](https://neon.tech/) Postgres, [Supabase](https://supabase.com/) Postgres, [Vercel Postgres](https://vercel.com/storage/postgres), or [Turso](https://turso.tech/).

## Development

```bash
npm install
npx prisma db push
npm run dev
```
