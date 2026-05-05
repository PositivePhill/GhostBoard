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

## Moderation / deletion

- **Public delete is off by default.** The Remove control is hidden unless you set `NEXT_PUBLIC_ALLOW_PUBLIC_DELETE=true` (anyone who can load the site can then delete posts from the UI).
- **Admin-only deletion:** set a strong `ADMIN_DELETE_TOKEN` (server-only; never commit a real value) and call `DELETE /api/messages/:id` with header `x-admin-token: <your token>`. If `ADMIN_DELETE_TOKEN` is unset, the API returns `403` with `{ "error": "Deletion is disabled." }`; a missing or wrong token returns `{ "error": "Not authorized." }`.
- Messages still **expire automatically** after 24 hours.

## Reactions / flags / feed

### Reactions

- **Likes** are anonymous counts on the server. The like control is shown by default; set **`NEXT_PUBLIC_ENABLE_LIKES=false`** to hide it entirely.

### Flags

- **Flag controls are hidden by default.** Set **`NEXT_PUBLIC_ENABLE_FLAGS=true`** to show a flag action on each message.
- **`FLAG_HIDE_THRESHOLD`** (server-only; default **`3`** if unset or invalid) controls moderation: messages with **`flags` ≥ threshold** are **hidden** from **`GET /api/messages`** (filtering stays on regardless of flag UI visibility).

### Auto-refresh

- The feed **auto-refreshes every 30 seconds** when idle (pauses while the compose field has text, a post submit is running, refresh is in-flight, or a like/flag request is running).

## Development

```bash
npm install
# Set DATABASE_URL to Postgres (see .env.example), then:
npx prisma migrate dev
# or: npx prisma db push
npm run dev
```
