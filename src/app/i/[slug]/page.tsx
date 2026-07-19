import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { computeRsvpCounts, isEventFull, isRsvpClosed } from "@/lib/events";
import { googleCalendarUrl, outlookCalendarUrl } from "@/lib/ics";
import { prisma } from "@/lib/prisma";
import { RsvpPanel } from "./rsvp-panel";

function formatDateTime(date: Date): string {
  return date.toLocaleString("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatDate(date: Date): string {
  return date.toLocaleDateString("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
}

function firstName(name: string): string {
  return name.trim().split(/\s+/)[0] || name;
}

async function loadEvent(slug: string) {
  return prisma.event.findUnique({
    where: { slug },
    include: {
      host: { select: { name: true, phoneVerifiedAt: true } },
      rsvps: { select: { status: true } },
    },
  });
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const event = await loadEvent(slug);
  if (!event) {
    return { title: "Invitation not found" };
  }

  const title = `${event.host.name} invited you: ${event.title}`;
  const description = `Reply by ${formatDate(event.rsvpDeadline)}.`;

  return {
    title,
    description,
    openGraph: { title, description, type: "website" },
    twitter: { card: "summary", title, description },
  };
}

export default async function InvitePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const event = await loadEvent(slug);

  if (!event) notFound();

  const counts = computeRsvpCounts(event.rsvps);
  const full = isEventFull(counts.going, event.guestCap);
  const verified = event.host.phoneVerifiedAt !== null;
  const closed = isRsvpClosed(event.status, event.rsvpDeadline);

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
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-6 p-6">
      <header className="flex flex-col gap-1">
        <p className="text-sm text-zinc-500">You&apos;re invited by</p>
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-2xl font-bold tracking-tight">
            {event.host.name}
          </h1>
          {verified ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-medium text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300">
              <svg
                viewBox="0 0 20 20"
                fill="currentColor"
                className="h-3.5 w-3.5"
                aria-hidden="true"
              >
                <path
                  fillRule="evenodd"
                  d="M16.7 5.3a1 1 0 0 1 0 1.4l-7.5 7.5a1 1 0 0 1-1.4 0l-3.5-3.5a1 1 0 1 1 1.4-1.4l2.8 2.79 6.8-6.79a1 1 0 0 1 1.4 0Z"
                  clipRule="evenodd"
                />
              </svg>
              Verified host
            </span>
          ) : null}
        </div>
      </header>

      <section className="flex flex-col gap-1">
        <h2 className="text-xl font-semibold">{event.title}</h2>
        <p className="text-zinc-700 dark:text-zinc-300">
          {formatDateTime(event.startsAt)}
        </p>
        {event.location ? (
          <p className="text-zinc-600 dark:text-zinc-400">{event.location}</p>
        ) : null}
      </section>

      <section className="rounded-xl border border-amber-300 bg-amber-50 p-4 dark:border-amber-800 dark:bg-amber-950/40">
        <p className="font-semibold text-amber-900 dark:text-amber-200">
          Please reply by {formatDate(event.rsvpDeadline)}
        </p>
        <p className="mt-1 text-sm text-amber-800 dark:text-amber-300">
          {event.whyDeadline}
        </p>
      </section>

      {closed ? (
        <section className="rounded-xl border border-zinc-200 p-6 text-center dark:border-zinc-800">
          <p className="font-medium">RSVPs are now closed</p>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
            Thanks for your interest — {firstName(event.host.name)} is no longer
            taking responses for this event.
          </p>
        </section>
      ) : (
        <RsvpPanel slug={event.slug} isFull={full} calendar={calendar} />
      )}
    </main>
  );
}
