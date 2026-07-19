import { headers } from "next/headers";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { closeRsvps } from "@/app/app/actions";
import { AddToCalendar } from "@/components/add-to-calendar";
import { requireHostId } from "@/lib/auth";
import { computeRsvpCounts, isEventFull } from "@/lib/events";
import { googleCalendarUrl, outlookCalendarUrl } from "@/lib/ics";
import { prisma } from "@/lib/prisma";
import { CopyLinkButton, EditTimesForm } from "./event-controls";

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
        <Stat label="No reply" value="—" />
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
                <span className="font-medium">{rsvp.guestName}</span>
                <span className="text-zinc-600 dark:text-zinc-400">
                  {statusLabel[rsvp.status] ?? rsvp.status} ·{" "}
                  {formatDateTime(rsvp.updatedAt)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {event.status === "OPEN" ? (
        <form action={closeRsvps}>
          <input type="hidden" name="eventId" value={event.id} />
          <button
            type="submit"
            className="rounded-full border border-red-300 px-4 py-2 text-sm font-medium text-red-700 dark:border-red-800 dark:text-red-400"
          >
            Close RSVPs now
          </button>
        </form>
      ) : (
        <p className="text-sm text-zinc-500">
          RSVPs are closed for this event.
        </p>
      )}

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
