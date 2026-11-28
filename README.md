<p align="center">
  <img src="public/favicon.webp" alt="GhostBoard icon: a glowing teal-white ghost with cyan and coral speed lines" width="96" />
</p>

<h1 align="center">GhostBoard</h1>

<p align="center"><strong>Anonymous thoughts that vanish after 24 hours.</strong><br/>No accounts. No names. Keep it human.</p>

<p align="center">
  <a href="https://ghost.possummatternstudios.com"><strong>Try the live board</strong></a> ·
  <a href="#quick-start">Run it yourself</a> ·
  <a href="#how-it-works">How it works</a>
</p>

<p align="center">
  <a href="https://github.com/PositivePhill/GhostBoard/actions/workflows/ci.yml"><img src="https://github.com/PositivePhill/GhostBoard/actions/workflows/ci.yml/badge.svg" alt="CI status" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-Apache%202.0-blue" alt="License: Apache 2.0" /></a>
</p>

<p align="center">
  <img src="docs/screenshot-desktop.jpg" alt="GhostBoard on desktop: glowing title, compose card with mood chips, and three posts with countdown bars (sample posts)" width="560" />
  <img src="docs/screenshot-phone.jpg" alt="GhostBoard on a phone" width="240" />
</p>

<p align="center"><sub>Screenshots use sample posts.</sub></p>

---

## What it is

A small public board where adults can post a thought without an account. Every post disappears from view after 24 hours. The interesting part is everything around that: screening before publish, abuse limits, a review queue, and honest wording about what the app can and cannot do.

## Highlights

**For visitors**

- Post 1 to 2000 characters with no sign-up, and tag a mood (Joy, Love, Calm, Blue, or Spooky)
- Live countdown and a draining bar on every post, fading in the last six hours
- Warning while typing if text looks like a phone number, email, address, or link
- Likes, a 30-post feed with "Load older whispers", and a 30-second refresh that pauses while you type
- Aurora night sky, floating ghosts, a fly-up when you post, and bursting hearts, all in plain CSS, with motion off for reduced-motion settings

**Safety and privacy**

- Phone numbers, emails, street addresses, and links are blocked before anything is saved
- Text is screened by OpenAI moderation: publish, reject, or hold for review. If the check cannot run, the post is held
- Self-harm signals show the 988 crisis line instead of publishing
- Token-protected admin page to approve, keep, delete, or place a legal hold on a post
- House rules and report address at `/rules`, privacy notes at `/privacy`
- Per-address rate limits, board-wide posting ceilings, and security headers including a Content-Security-Policy

## How it works

```mermaid
flowchart LR
  A[New post] --> B{Rate limits and<br/>contact-detail filter}
  B -- blocked --> X[Friendly message]
  B -- ok --> C{OpenAI moderation}
  C -- clear violation or self-harm --> X
  C -- borderline or unavailable --> D[Held for admin review]
  C -- ok --> E[Live for 24 hours]
  D -- approved --> E
  E --> F[Hidden at expiry,<br/>deleted by cleanup]
  E -. legal hold .-> G[Hidden and preserved]
```

Design choices worth a look:

| Choice | Why | Where |
| --- | --- | --- |
| Moderation fails closed | An outage should never publish unchecked text | [`lib/moderation.ts`](lib/moderation.ts) |
| Paging by time and id | Stays correct when posts expire between pages | [`lib/feedCursor.ts`](lib/feedCursor.ts) |
| Constant-time admin token check with limited attempts | Slows guessing | [`lib/adminAuth.ts`](lib/adminAuth.ts) |
| Scheduled cleanup | Deletion should not depend on visitors | [`app/api/cron/cleanup/route.ts`](app/api/cron/cleanup/route.ts) |
| Additive database changes | The live site keeps working during an upgrade | [`prisma/migrations`](prisma/migrations) |

## Known limits

Read these before running your own public board.

- Moderation is best effort. The filter misses some formats (such as seven-digit numbers or "name at site dot com") and sometimes blocks innocent text. Names are not detected.
- One like and one flag per visitor are remembered only in the browser, so likes can be inflated.
- Per-address limits live in server memory, so they are a speed bump, not a guarantee. A large flood can still crowd out real posts.
- A legal hold preserves the post as stored. It is not a backup, an export, or legal compliance.
- "18+" is a statement, not age verification.

## Tech stack

Next.js 15 (App Router), React 19, TypeScript, PostgreSQL with Prisma 6, plain CSS and Tailwind CSS 4, Vitest, GitHub Actions, and Vercel.

## Quick start

You need Node.js 22.12 or newer and a PostgreSQL database.

```bash
git clone https://github.com/PositivePhill/GhostBoard.git
cd GhostBoard
npm install
cp .env.example .env        # then edit .env
npx prisma migrate dev
npm run dev
```

Open http://localhost:3000.

In `.env`, set `DATABASE_URL`. Without `OPENAI_API_KEY`, every post is held for review, so set it or approve posts at `/admin`. Admin access is off until `ADMIN_DELETE_TOKEN` has a long random value.

## Environment variables

| Variable | Default | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | required | Postgres connection string, usually with `?sslmode=require` |
| `OPENAI_API_KEY` | unset | Text moderation. Post text is sent to OpenAI. Without it, every post is held |
| `ADMIN_DELETE_TOKEN` | unset | Enables the admin page and admin delete |
| `CRON_SECRET` | unset | Authorizes the cleanup address. Without it, that address refuses everyone |
| `NEXT_PUBLIC_SITE_URL` | `https://$VERCEL_URL` on Vercel, else `http://localhost:3000` | Public URL for share previews. Set it in production |
| `NEXT_PUBLIC_ENABLE_LIKES` | `true` | Set `false` to turn likes off |
| `NEXT_PUBLIC_ENABLE_FLAGS` | `false` | Set `true` to turn flagging on |
| `FLAG_HIDE_THRESHOLD` | `3` | Flags needed to hide a post |
| `NEXT_PUBLIC_ALLOW_PUBLIC_DELETE` | `false` | Lets **anyone** delete any post. Leave off in production |

`NEXT_PUBLIC_*` values are fixed at build time, so rebuild or redeploy after changing them. Never commit real values.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Development server |
| `npm run build` | `prisma generate`, then `next build` |
| `npm start` | Serve the production build |
| `npm test` | Unit tests |
| `npm run lint` | ESLint |
| `npm run format` / `npm run format:check` | Prettier |
| `npm run db:push` | Push the schema without migrations |
| `npm run db:studio` | Open Prisma Studio |

CI runs the format check, lint, tests, build, and type check on every pull request.

## API

| Route | Purpose |
| --- | --- |
| `GET /api/messages` | 30 visible posts, newest first, plus `nextCursor`. `?before=<nextCursor>` returns older ones |
| `POST /api/messages` | `{ "content": "...", "mood": "calm" }` (`mood` optional). `201` published, `202` held |
| `POST /api/messages/:id/like` | `{ "liked": true }` or `{ "liked": false }` |
| `POST /api/messages/:id/flag` | Add one flag (only when flags are on) |
| `DELETE /api/messages/:id` | Delete. Admin token required unless public delete is on. `409` if on legal hold |
| `GET /api/admin/messages` | Admin: up to 200 posts, held ones first |
| `POST /api/admin/messages/:id/approve` | Admin: publish a held post |
| `POST /api/admin/messages/:id/keep` | Admin: clear flags |
| `POST /api/admin/messages/:id/hold` | Admin: `{ "hold": true }` or `false` |
| `GET /api/cron/cleanup` | Scheduled deletion, with `Authorization: Bearer <CRON_SECRET>` |

Admin routes use the header `x-admin-token`. The admin page is at `/admin`; the token is held in memory only.

## Limits

| What | Limit |
| --- | --- |
| Posting, per address | 5 per minute |
| Likes, per address | 30 per minute |
| Flags, per address | 5 per 10 minutes, and 1 per post per 24 hours |
| Admin requests, per address | 30 per minute |
| Saved posts, whole board | 30 per minute and 3000 per 24 hours |
| Post attempts, whole board, per server instance | 60 per minute |

Over a limit returns `429`. Client addresses come from `x-real-ip` or `x-forwarded-for`, which Vercel sets; on another host, make sure your proxy overwrites them.

The Content-Security-Policy in `next.config.ts` allows inline scripts and styles, which Next.js needs on static pages. Adding a third-party script, font, or image host means updating it.

## Deployment

GhostBoard needs a server and a database, so static hosts such as GitHub Pages will not work.

1. Create a hosted Postgres database.
2. Set the environment variables in your host.
3. Apply the schema with `npx prisma migrate deploy`. `npm run build` does **not** run migrations. Apply new migrations **before** deploying code that needs them.
4. Deploy. `vercel.json` schedules hourly cleanup on Vercel (hourly schedules need a paid plan). On other hosts, call `/api/cron/cleanup` on your own schedule.

If you run your own copy, change the contact address in `app/rules/page.tsx` and `app/privacy/page.tsx`, and review that wording.

## Roadmap

- Shared rate limiting across server instances
- Server-enforced one like and one flag per visitor
- Better contact-detail detection
- Terms of use page

## License and credits

Designed and built by [Phillip Mattern](https://github.com/PositivePhill) at **Possum Mattern Studios**.

Licensed under the [Apache License 2.0](LICENSE).
