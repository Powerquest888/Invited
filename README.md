# Invited

Invited is an event invitation and RSVP web app where a trusted, named host invites guests to an event that has a hard RSVP deadline. Guests RSVP straight from a shareable link with no account — just their name and phone number — and every invitation prominently shows the host's verified name rather than an anonymous link. Because the host needs final numbers to make a booking, every event has an RSVP deadline (always before the event start) and a short "why this deadline matters" message shown to guests. Guests choose Going, Maybe, or Can't make it; Maybes get a final nudge at the deadline and auto-convert to Declined if they don't confirm, so the host's headcount is always real. Automatic SMS reminders keep non-responders and confirmed guests on track, and accepted guests can download an `.ics` calendar file with reminders built in.

## Tech stack

- Next.js (App Router) + TypeScript + Tailwind CSS
- PostgreSQL via Prisma ORM
- Twilio Verify (host phone verification) and Twilio Messaging (reminder SMS)
- Vitest (unit tests) and Playwright (RSVP happy path)
- Deployed on Vercel with Postgres on Neon (or Vercel Postgres)

## Running locally

Requires Node.js 20.19+ (or 22+) and a PostgreSQL database.

1. Install dependencies:

   ```bash
   npm install
   ```

2. Create your local environment file and fill in the values:

   ```bash
   cp .env.example .env
   ```

   See `.env.example` for every variable the app uses (database, Twilio, base URL, cron secret).

3. Generate the Prisma client (and run migrations once models exist):

   ```bash
   npm run prisma:generate
   # npm run prisma:migrate   # once the schema defines models
   ```

4. Start the dev server:

   ```bash
   npm run dev
   ```

   Open [http://localhost:3000](http://localhost:3000).

## Scripts

| Command                     | Description                                   |
| --------------------------- | --------------------------------------------- |
| `npm run dev`               | Start the Next.js dev server                  |
| `npm run build`             | Production build                              |
| `npm start`                 | Serve the production build                    |
| `npm run lint`              | Run ESLint                                    |
| `npm run typecheck`         | Run the TypeScript compiler (no emit)         |
| `npm run format`            | Format with Prettier                          |
| `npm run format:check`      | Check formatting with Prettier                |
| `npm test`                  | Run unit tests (Vitest)                       |
| `npm run test:e2e`          | Run end-to-end tests (Playwright)             |
| `npm run prisma:seed`       | Seed a sample host + event                    |
| `npm run reminders:dry-run` | Preview the SMS each reminder kind would send |

## Reminder engine

Reminders are stored as `ReminderJob` rows and fired by an internal route,
`POST /api/cron/dispatch`, protected by the `CRON_SECRET` header (either
`x-cron-secret: <secret>` or `Authorization: Bearer <secret>`). Each run claims
due jobs with `SELECT … FOR UPDATE SKIP LOCKED` and flips their status so two
concurrent runs never double-send. Recipients are resolved per reminder kind
(deadline reminders → still-Maybe guests; event reminders → confirmed Going
guests); opted-out guests (who texted STOP) are always skipped. Messages go out
via Twilio Messaging, or are logged when `TWILIO_MOCK=true`.

When the deadline's final Maybe nudge fires, a `MAYBE_AUTOCONVERT` job is
scheduled for six hours later; when it runs, any RSVP still Maybe flips to
Declined (recorded with `statusSource = SYSTEM`) so the host's headcount is real.

**Dry run:** `POST /api/cron/dispatch?dryRun=true` reports what would be sent
without sending or mutating anything, and `npm run reminders:dry-run` prints the
exact SMS each kind would send for the seeded sample event.

**Scheduling:** `vercel.json` runs the dispatch route every 5 minutes via Vercel
Cron. Because cron granularity is 5 minutes, the 30-minutes-before reminder may
land up to ~5 minutes late. If tighter timing is required, we'd move to Inngest
(flagged for approval before adding).

## Host dashboard

The event dashboard (`/app/events/[id]`) is the host's "final numbers" control
room: a countdown to the RSVP deadline that switches to a
"Your final number is N — time to book" banner once the deadline passes, and a
copyable plain-text guest list for pasting into a booking email.

Hosts can **add expected guests by hand** (name + phone, stored as `HOST_ADDED`
with status Maybe) so reminder nudges reach people who never opened the link,
and trigger **"Nudge non-responders now"**, which queues an immediate reminder
to still-Maybe guests. The nudge is rate-limited server-side to once per 24h per
event (tracked via `Event.lastNudgeAt`). Hosts can also close/reopen RSVPs and
**cancel** an event — cancelling skips its pending reminders and texts the Going
guests that it's off.

## Design

The UI follows an editorial paper-and-green system. The palette and typography
(Fraunces for display, Public Sans for body, IBM Plex Mono for meta) are defined
once as `@theme` tokens in `src/app/globals.css` and consumed through Tailwind
utilities (`bg-paper`, `text-ink`, `border-line`, `font-serif`, …) plus a few
component classes (`.btn`, `.field`, `.card`, `.stamp`). Fonts are self-hosted
via `next/font`. The guest invitation (`/i/[slug]`) leads with the host's name
and a rotated "Reply by" stamp, with an amber "why this deadline matters"
callout. Dark variants are opt-in via a `.dark` ancestor (never the OS setting),
every interactive element has a visible green focus ring, and all non-essential
motion is disabled under `prefers-reduced-motion`.
