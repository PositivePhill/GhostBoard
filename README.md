<p align="center">
  <img src="public/favicon.webp" alt="GhostBoard icon: a glowing teal-white ghost with cyan and coral speed lines" width="96" />
</p>

<h1 align="center">GhostBoard</h1>

<p align="center"><strong>Anonymous thoughts that vanish after 24 hours.</strong><br/>No accounts. No names. Keep it human.</p>

<p align="center">
  <a href="https://ghost.possummatternstudios.com">Live demo</a>
</p>

<p align="center">
  <a href="https://github.com/PositivePhill/GhostBoard/actions/workflows/ci.yml"><img src="https://github.com/PositivePhill/GhostBoard/actions/workflows/ci.yml/badge.svg" alt="CI status" /></a>
</p>

<p align="center">
  <img src="public/og/ghostboard-card.png" alt="GhostBoard share card: Anonymous, 24 hour expiry" width="720" />
</p>

---

## Features

- **Anonymous posting.** No sign-up, no profiles, no names. Posts are 1 to 2000 characters.
- **24-hour expiry.** Every post expires 24 hours after it is created and is then hidden from the feed.
- **Legal hold.** From `/admin`, a post can be preserved: it leaves the public feed and is skipped by cleanup and delete until released.
- **Cleanup.** Expired rows (except held ones) are deleted hourly by a Vercel cron job (`vercel.json`, needs `CRON_SECRET`) and also when the feed is loaded. On other hosts, call `/api/cron/cleanup` on a schedule. If cleanup on load fails, the API logs a warning and still serves the live feed.
- **Privacy page.** `/privacy` describes what is stored and who processes it. Edit it if you run your own copy.
- **Design.** Aurora fog background, glowing title, glass cards, and a countdown bar on every post. Plain CSS in `app/board.css`; motion is off when reduced motion is requested.
- **Compose box.** Warns while you type if text looks like a phone number, email, address, or link, shows how full the post is, and confirms when it is sent.
- **Pre-publish checks.** Contact details, street addresses, and links are blocked. Text is then screened by OpenAI moderation: posts are published, rejected, or held for admin review. If the check cannot run, the post is held. Best effort only.
- **Mood chips.** Optionally tag a post Joy, Love, Calm, Blue, or Spooky; the card takes that color.
- **Ghost animations.** The title ghost floats and blinks, a ghost flies up when you post, and hearts burst when you like. All CSS, and off when reduced motion is requested.
- **Night sky.** Twinkling stars, faint wandering ghosts, and a bobbing ghost while the feed loads.
- **Paged feed.** 30 posts at a time, with a button for older ones.
- **Live countdown.** Each post shows its time left, ticking every second, and fades during its last six hours.
- **Anonymous likes.** Server-side counts, shown by default. One like per post is remembered in the browser only; the server does not enforce it.
- **Optional flagging.** The flag button is hidden by default. Posts at or above the flag threshold are hidden from the feed. One flag per post is remembered in the browser only.
- **Moderation.** Public delete is off. A token-protected admin page reviews, keeps, and deletes posts.
- **Live feed.** Auto-refreshes every 30 seconds and pauses while the compose box has text or a load, post, like, or flag request is running.

**Current limits:** rate limits are best-effort (see [Rate limits](#rate-limits)). See the [roadmap](#roadmap) before running this as an open public board.

## Tech stack

| Layer | Tool |
| --- | --- |
| Framework | Next.js 15 (App Router, Route Handlers), React 19 |
| Language | TypeScript |
| Styling | Tailwind CSS 4 |
| Database | PostgreSQL |
| ORM | Prisma 6 |
| Hosting | Vercel |

## Quick start

You need Node.js 18.18 or newer and a PostgreSQL database.

```bash
git clone https://github.com/PositivePhill/GhostBoard.git
cd GhostBoard
npm install
cp .env.example .env        # then edit .env, see below
npx prisma migrate dev      # or: npm run db:push
npm run dev
```

In `.env`, set `DATABASE_URL`. Admin delete is disabled while `ADMIN_DELETE_TOKEN` is empty; set a long random value to enable it.

Open http://localhost:3000.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Development server (Turbopack) |
| `npm run build` | `prisma generate`, then `next build` |
| `npm start` | Serve the production build |
| `npm run lint` | Run ESLint |
| `npm test` | Run the unit tests (Vitest) |
| `npm run format` | Format the code with Prettier |
| `npm run format:check` | Check formatting without changing files |
| `npm run db:push` | Push the Prisma schema without migrations |
| `npm run db:studio` | Open Prisma Studio |

`prisma generate` also runs automatically after `npm install`.

## Environment variables

| Variable | Scope | Default | Purpose |
| --- | --- | --- | --- |
| `DATABASE_URL` | Server | required | Postgres connection string, usually with `?sslmode=require` |
| `NEXT_PUBLIC_SITE_URL` | Public | `https://$VERCEL_URL` on Vercel, else `http://localhost:3000` | Public site URL for Open Graph share previews. Set it in production: the Vercel fallback is a per-deployment URL that may be access protected. |
| `OPENAI_API_KEY` | Server | unset | Text moderation. Without it, every post is held for review. Post text is sent to OpenAI |
| `ADMIN_DELETE_TOKEN` | Server | unset | Enables the admin page and admin delete. Never commit a real value |
| `NEXT_PUBLIC_ALLOW_PUBLIC_DELETE` | Public | `false` | Set `true` to show a Remove button and let anyone delete any post, with no token. Leave off in production |
| `NEXT_PUBLIC_ENABLE_LIKES` | Public | `true` | Set `false` to hide the like button |
| `NEXT_PUBLIC_ENABLE_FLAGS` | Public | `false` | Set `true` to turn flagging on. Otherwise the button is hidden and the API refuses flags |
| `CRON_SECRET` | Server | unset | Authorizes the hourly cleanup. Without it the cleanup address refuses everyone |
| `FLAG_HIDE_THRESHOLD` | Server | `3` | Flags needed to hide a post from the feed. Invalid values fall back to `3` |

`NEXT_PUBLIC_*` values are fixed at build time, so rebuild or redeploy after changing them.

Example shape:

```bash
DATABASE_URL="postgresql://USER:PASSWORD@HOST:PORT/DATABASE?sslmode=require"
```

## API

| Route | Purpose |
| --- | --- |
| `GET /api/messages` | 30 unexpired, published posts under the flag threshold, newest first, plus `nextCursor`. `?before=<nextCursor>` returns older ones. The first page also runs cleanup |
| `POST /api/messages` | Create a post: `{ "content": "...", "mood": "calm" }`. `mood` is optional: `joy`, `love`, `calm`, `blue`, or `spooky` |
| `POST /api/admin/messages/:id/approve` | Admin only: publish a held post |
| `POST /api/admin/messages/:id/hold` | Admin only: `{ "hold": true }` preserves a post, `false` releases it |
| `POST /api/messages/:id/like` | Add or remove a like: `{ "liked": true }` or `{ "liked": false }` |
| `POST /api/messages/:id/flag` | Add one flag |
| `DELETE /api/messages/:id` | Delete a post (see Moderation) |
| `GET /api/admin/messages` | Admin only: up to 200 posts: those under legal hold, then unexpired ones |
| `POST /api/admin/messages/:id/keep` | Admin only: clear a post's flags |

## Rate limits

Per client IP. Over the limit returns `429` with a `Retry-After` header.

| Action | Limit |
| --- | --- |
| Create post | 5 per minute |
| Like or unlike | 30 per minute |
| Flag | 5 per 10 minutes, and 1 per post per 24 hours |

Counts are held in memory, so each server instance counts separately and counts reset on restart or redeploy. They slow casual abuse but are not a hard guarantee. The client IP comes from `x-real-ip` or `x-forwarded-for`, which Vercel sets; on another host, make sure your proxy overwrites them.

## Security headers

`next.config.ts` sends a Content-Security-Policy, `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, and `Permissions-Policy` on every route. The policy allows inline scripts and styles, which Next.js needs on static pages, so it limits where content can load from but is not a full defence against injected scripts. Adding a third-party script, font, or image host means updating the policy. On Vercel previews it also blocks the Vercel toolbar.

The whole board also has ceilings, whoever is posting: 30 saved posts per minute, 3000 per 24 hours, and 60 attempts per minute per server instance. A flood can still crowd out honest posts, but it cannot run through the database or moderation allowance unchecked.

## Moderation

- **Held posts** show only in `/admin`, with **Approve** and **Delete** and a count of how many are waiting. They expire 24 hours after posting, like any other.
- **House rules and reports:** `/rules` lists what is not allowed and gives the report email. The address is set in `app/rules/page.tsx`; change it if you run your own copy.
- **Admin page:** open `/admin` and paste the value of `ADMIN_DELETE_TOKEN`. You can delete any current post, or **Keep** a flagged one, which clears its flags. The token is held in memory only, so a reload asks for it again.
- Admin requests send the `x-admin-token` header and are limited to 30 per minute per IP.
- **Admin delete:** `DELETE /api/messages/:id` with header `x-admin-token: <token>`. Success returns `204`.
  - If `ADMIN_DELETE_TOKEN` is unset, the API returns `403` with `{ "error": "Deletion is disabled." }`.
  - A missing or wrong token returns `403` with `{ "error": "Not authorized." }`.
  - If `NEXT_PUBLIC_ALLOW_PUBLIC_DELETE=true`, no token is checked.
- Flagged posts are hidden, not deleted, until you act on them or they expire.
- Posts still expire after 24 hours, unless under legal hold. A hold keeps only the post as stored; it is not a backup, an export, or proof of legal compliance. Posts already deleted cannot be recovered.
- Deleting a held post returns `409`.

## Deployment

GhostBoard needs API routes and a server-side database, so **static hosts like GitHub Pages will not work**. Vercel or another full-stack host is a good fit.

1. Create a hosted Postgres database (Neon, Supabase, or similar). SQLite does not work: the schema targets PostgreSQL.
2. Set `DATABASE_URL`, `NEXT_PUBLIC_SITE_URL`, and any moderation variables in your Vercel project.
3. Apply the schema. `npm run build` does **not** run migrations, so either run `npx prisma migrate deploy` against the production database yourself, or set the build command to `prisma generate && prisma migrate deploy && next build`.
4. Deploy.

Until the schema exists on the target database, any API call that touches Prisma will fail.

## Roadmap

- Shared (durable) rate limiting across server instances
- Server-enforced one like and one flag per visitor

## License and credits

Designed and built by [Phillip Mattern](https://github.com/PositivePhill) at **Possum Mattern Studios**.

Licensed under the [Apache License 2.0](LICENSE).
