import { headers } from "next/headers";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { closeRsvps, reopenRsvps } from "@/app/app/actions";
import { AddToCalendar } from "@/components/add-to-calendar";
import { requireHostId } from "@/lib/auth";
import {
  buildGuestListSummary,
  canNudge,
  computeRsvpCounts,
  formatCountdown,
  hoursUntilNudgeAllowed,
  isDeadlinePassed,
  isEventFull,
} from "@/lib/events";
import { googleCalendarUrl, outlookCalendarUrl } from "@/lib/ics";
import { prisma } from "@/lib/prisma";
import {
  AddGuestForm,
  CancelEventButton,
  CopyLinkButton,
  CopySummaryButton,
  EditTimesForm,
  NudgeButton,
} from "./event-controls";

function formatDateTime(date: Date): string {
  return date.toLocaleString("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

const statusLabel: Record<string, string> = {
  GOING: "Going",
  MAYBE: "Maybe",
  DECLINED: "Can't make it",
};

async function shareBaseUrl(): Promise<string> {
  if (process.env.APP_BASE_URL) return process.env.APP_BASE_URL;
  const h = await headers();
  const host = h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? "http";
  return `${proto}://${host}`;
}

export default async function EventDashboard({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const hostId = await requireHostId();

  const event = await prisma.event.findUnique({
    where: { id },
    include: {
      host: { select: { name: true } },
      rsvps: { orderBy: { updatedAt: "desc" } },
    },
  });

  if (!event) notFound();
  if (event.hostId !== hostId) redirect("/app");

  const counts = computeRsvpCounts(event.rsvps);
  const full = isEventFull(counts.going, event.guestCap);
  const shareUrl = `${await shareBaseUrl()}/i/${event.slug}`;
  const summary = buildGuestListSummary(event, event.rsvps);
  const nudgeAllowed = canNudge(event.lastNudgeAt);
  const nudgeHint = nudgeAllowed
    ? null
    : `You can nudge again in about ${hoursUntilNudgeAllowed(
        event.lastNudgeAt,
      )} hour(s).`;
  const deadlinePassed = isDeadlinePassed(event.rsvpDeadline);
  const countdown = formatCountdown(event.rsvpDeadline);

  const calInput = {
    uid: `${event.slug}@invited`,
    title: event.title,
    startsAt: event.startsAt,
    endsAt: event.endsAt,
    location: event.location,
    hostName: event.host.name,
    whyDeadline: event.whyDeadline,
  };
  const calendar = {
    ics: `/i/${event.slug}/calendar.ics`,
    google: googleCalendarUrl(calInput),
    outlook: outlookCalendarUrl(calInput),
  };

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 p-6">
      <div>
        <Link href="/app" className="text-sm text-zinc-500 hover:underline">
          ← Back to events
        </Link>
        <div className="mt-2 flex items-start justify-between gap-4">
          <h1 className="text-2xl font-semibold tracking-tight">
            {event.title}
          </h1>
          <span className="text-xs tracking-wide text-zinc-500 uppercase">
            {event.status}
          </span>
        </div>
        {event.location ? (
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
            {event.location}
          </p>
        ) : null}
        <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
          Starts {formatDateTime(event.startsAt)} · RSVP by{" "}
          {formatDateTime(event.rsvpDeadline)}
        </p>
      </div>

      {event.status === "CANCELLED" ? (
        <div className="rounded-lg border border-zinc-300 bg-zinc-100 p-4 text-center dark:border-zinc-700 dark:bg-zinc-900">
          <p className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
            This event has been cancelled.
          </p>
        </div>
      ) : deadlinePassed ? (
        <div className="rounded-lg border border-emerald-300 bg-emerald-50 p-4 text-center dark:border-emerald-800 dark:bg-emerald-950">
          <p className="text-lg font-semibold text-emerald-800 dark:text-emerald-300">
            Your final number is {counts.going} — time to book
          </p>
        </div>
      ) : (
        <div className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-center dark:border-amber-800 dark:bg-amber-950">
          <p className="text-xs tracking-wide text-amber-700 uppercase dark:text-amber-400">
            RSVP deadline
          </p>
          <p className="mt-1 font-mono text-lg font-semibold text-amber-900 dark:text-amber-200">
            {countdown}
          </p>
        </div>
      )}

      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat
          label={event.guestCap ? `Going / ${event.guestCap}` : "Going"}
          value={
            event.guestCap
              ? `${counts.going}/${event.guestCap}${full ? " · full" : ""}`
              : String(counts.going)
          }
        />
        <Stat label="Maybe" value={String(counts.maybe)} />
        <Stat label="Declined" value={String(counts.declined)} />
        <Stat label="On list" value={String(counts.responded)} />
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="text-sm font-medium">Shareable link</h2>
        <div className="flex flex-wrap items-center gap-2">
          <code className="flex-1 truncate rounded-md border border-zinc-200 px-3 py-2 text-sm dark:border-zinc-800">
            {shareUrl}
          </code>
          <CopyLinkButton url={shareUrl} />
        </div>
        <AddToCalendar links={calendar} />
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="text-sm font-medium">Responses</h2>
        {event.rsvps.length === 0 ? (
          <p className="text-sm text-zinc-500">No responses yet.</p>
        ) : (
          <ul className="flex flex-col divide-y divide-zinc-200 dark:divide-zinc-800">
            {event.rsvps.map((rsvp) => (
              <li
                key={rsvp.id}
                className="flex items-center justify-between gap-3 py-2 text-sm"
              >
                <span className="font-medium">
                  {rsvp.guestName}
                  {rsvp.source === "HOST_ADDED" ? (
                    <span className="ml-2 text-xs font-normal text-zinc-400">
                      added by you
                    </span>
                  ) : null}
                </span>
                <span className="text-zinc-600 dark:text-zinc-400">
                  {statusLabel[rsvp.status] ?? rsvp.status} ·{" "}
                  {formatDateTime(rsvp.updatedAt)}
                </span>
              </li>
            ))}
          </ul>
        )}
        <CopySummaryButton summary={summary} />
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="text-sm font-medium">Add an expected guest</h2>
        <p className="text-xs text-zinc-500">
          Adds them to the reminder list so nudges reach people who never opened
          the link.
        </p>
        <AddGuestForm eventId={event.id} />
      </section>

      <section className="flex flex-col gap-3 border-t border-zinc-200 pt-6 dark:border-zinc-800">
        <h2 className="text-sm font-medium">Host tools</h2>
        {event.status !== "CANCELLED" ? (
          <NudgeButton
            eventId={event.id}
            disabled={!nudgeAllowed}
            hint={nudgeHint}
          />
        ) : null}

        <div className="flex flex-wrap gap-2">
          {event.status === "OPEN" ? (
            <form action={closeRsvps}>
              <input type="hidden" name="eventId" value={event.id} />
              <button
                type="submit"
                className="rounded-full border border-zinc-300 px-4 py-2 text-sm font-medium dark:border-zinc-700"
              >
                Close RSVPs now
              </button>
            </form>
          ) : null}
          {event.status === "CLOSED" ? (
            <form action={reopenRsvps}>
              <input type="hidden" name="eventId" value={event.id} />
              <button
                type="submit"
                className="rounded-full border border-zinc-300 px-4 py-2 text-sm font-medium dark:border-zinc-700"
              >
                Reopen RSVPs
              </button>
            </form>
          ) : null}
          {event.status !== "CANCELLED" ? (
            <CancelEventButton eventId={event.id} />
          ) : null}
        </div>
        {event.status === "CLOSED" ? (
          <p className="text-sm text-zinc-500">
            RSVPs are closed for this event.
          </p>
        ) : null}
      </section>

      <section className="flex flex-col gap-3 border-t border-zinc-200 pt-6 dark:border-zinc-800">
        <h2 className="text-sm font-medium">Edit timing</h2>
        <p className="text-xs text-zinc-500">
          Changing these regenerates pending reminders; already-sent reminders
          are never resent.
        </p>
        <EditTimesForm
          eventId={event.id}
          startsAt={event.startsAt.toISOString()}
          rsvpDeadline={event.rsvpDeadline.toISOString()}
        />
      </section>
    </main>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-zinc-200 p-3 dark:border-zinc-800">
      <p className="text-xs text-zinc-500">{label}</p>
      <p className="mt-1 text-lg font-semibold">{value}</p>
    </div>
  );
}
