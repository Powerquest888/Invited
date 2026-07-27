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
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-5 py-8">
      <div>
        <Link
          href="/app"
          className="text-ink-soft font-mono text-[12.5px] hover:underline"
        >
          ← Back to events
        </Link>
        <p className="field-label mt-3">Organiser dashboard</p>
        <div className="mt-1 flex items-start justify-between gap-4">
          <h1 className="font-serif text-[32px] font-semibold tracking-[-0.01em]">
            {event.title}
          </h1>
          <span className="text-ink-soft mt-2 text-xs tracking-wide uppercase">
            {event.status}
          </span>
        </div>
        {event.location ? (
          <p className="text-ink-soft mt-1 font-mono text-[13px]">
            {event.location}
          </p>
        ) : null}
        <p className="text-ink-soft mt-1 font-mono text-[13px]">
          Starts {formatDateTime(event.startsAt)} · RSVP by{" "}
          {formatDateTime(event.rsvpDeadline)}
        </p>
      </div>

      {event.status === "CANCELLED" ? (
        <div className="border-line bg-paper rounded-[14px] border-[1.5px] p-4 text-center">
          <p className="text-ink-soft text-sm font-medium">
            This event has been cancelled.
          </p>
        </div>
      ) : deadlinePassed ? (
        <div className="border-green bg-green-soft rounded-[14px] border-[1.5px] p-5 text-center">
          <p className="text-green font-serif text-[22px] font-semibold">
            Your final number is {counts.going} — time to book
          </p>
        </div>
      ) : (
        <div className="border-amber bg-amber-soft rounded-[14px] border-[1.5px] p-5 text-center">
          <p className="text-amber field-label">RSVP deadline</p>
          <p className="text-amber mt-1 font-mono text-[22px] font-semibold">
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
          tone="green"
        />
        <Stat label="Maybe" value={String(counts.maybe)} tone="amber" />
        <Stat label="Declined" value={String(counts.declined)} tone="red" />
        <Stat label="On list" value={String(counts.responded)} tone="ink" />
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="field-label">Shareable link</h2>
        <div className="flex flex-wrap items-center gap-2">
          <code className="border-line bg-card flex-1 truncate rounded-[10px] border-[1.5px] px-3 py-2 font-mono text-sm">
            {shareUrl}
          </code>
          <CopyLinkButton url={shareUrl} />
        </div>
        <AddToCalendar links={calendar} />
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="field-label">Responses</h2>
        {event.rsvps.length === 0 ? (
          <p className="card text-ink-soft p-6 text-sm">No responses yet.</p>
        ) : (
          <ul className="card divide-line flex flex-col divide-y overflow-hidden">
            {event.rsvps.map((rsvp) => (
              <li
                key={rsvp.id}
                className="flex items-center justify-between gap-3 px-[18px] py-3 text-[15px]"
              >
                <span className="font-semibold">
                  {rsvp.guestName}
                  {rsvp.source === "HOST_ADDED" ? (
                    <span className="text-ink-soft ml-2 text-xs font-normal">
                      added by you
                    </span>
                  ) : null}
                </span>
                <StatusPill status={rsvp.status} />
              </li>
            ))}
          </ul>
        )}
        <CopySummaryButton summary={summary} />
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="field-label">Add an expected guest</h2>
        <p className="text-ink-soft text-xs">
          Adds them to the reminder list so nudges reach people who never opened
          the link.
        </p>
        <AddGuestForm eventId={event.id} />
      </section>

      <section className="border-line flex flex-col gap-3 border-t pt-6">
        <h2 className="field-label">Host tools</h2>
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
                className="btn btn-ghost !px-4 !py-2 !text-sm"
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
                className="btn btn-ghost !px-4 !py-2 !text-sm"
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
          <p className="text-ink-soft text-sm">
            RSVPs are closed for this event.
          </p>
        ) : null}
      </section>

      <section className="border-line flex flex-col gap-3 border-t pt-6">
        <h2 className="field-label">Edit timing</h2>
        <p className="text-ink-soft text-xs">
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

const STAT_TONE: Record<string, string> = {
  green: "border-green bg-green-soft text-green",
  amber: "border-amber bg-amber-soft text-amber",
  red: "border-red bg-red-soft text-red",
  ink: "border-line bg-card text-ink",
};

function Stat({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone: keyof typeof STAT_TONE;
}) {
  return (
    <div className={`rounded-[14px] border-[1.5px] p-4 ${STAT_TONE[tone]}`}>
      <p className="font-serif text-[28px] leading-none font-bold">{value}</p>
      <p className="field-label mt-1.5 text-current">{label}</p>
    </div>
  );
}

const PILL_TONE: Record<string, string> = {
  GOING: "bg-green-soft text-green",
  MAYBE: "bg-amber-soft text-amber",
  DECLINED: "bg-red-soft text-red",
};

function StatusPill({ status }: { status: string }) {
  return (
    <span
      className={`rounded-full px-2.5 py-0.5 font-mono text-[12.5px] font-semibold ${
        PILL_TONE[status] ?? "bg-paper text-ink-soft"
      }`}
    >
      {statusLabel[status] ?? status}
    </span>
  );
}
