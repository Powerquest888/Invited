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

| Command                | Description                           |
| ---------------------- | ------------------------------------- |
| `npm run dev`          | Start the Next.js dev server          |
| `npm run build`        | Production build                      |
| `npm start`            | Serve the production build            |
| `npm run lint`         | Run ESLint                            |
| `npm run typecheck`    | Run the TypeScript compiler (no emit) |
| `npm run format`       | Format with Prettier                  |
| `npm run format:check` | Check formatting with Prettier        |
| `npm test`             | Run unit tests (Vitest)               |
| `npm run test:e2e`     | Run end-to-end tests (Playwright)     |
