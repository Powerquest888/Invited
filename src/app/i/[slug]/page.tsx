import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { computeRsvpCounts, isEventFull, isRsvpClosed } from "@/lib/events";
import { googleCalendarUrl, outlookCalendarUrl } from "@/lib/ics";
import { prisma } from "@/lib/prisma";
import { RsvpPanel } from "./rsvp-panel";

function formatDate(date: Date): string {
  return date.toLocaleDateString("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
}

function formatShort(date: Date): string {
  return date.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

function formatTime(date: Date): string {
  return date.toLocaleTimeString("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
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

  const placesLeft = event.guestCap
    ? Math.max(event.guestCap - counts.going, 0)
    : null;

  return (
    <main className="mx-auto flex w-full max-w-[560px] flex-1 flex-col gap-4 px-5 py-9">
      <div className="card relative px-8 pt-9 pb-8 shadow-[0_2px_0_var(--color-line),0_16px_40px_rgba(23,37,30,0.08)]">
        <div className="absolute top-[22px] right-[22px]">
          <span className="stamp">
            {closed
              ? "RSVP closed"
              : `Reply by ${formatShort(event.rsvpDeadline)}`}
          </span>
        </div>

        <header className="flex flex-col">
          <p className="field-label text-green">You&apos;re invited by</p>
          <h1 className="text-ink mt-0.5 font-serif text-[42px] leading-[1.05] font-bold tracking-[-0.02em]">
            {event.host.name}
          </h1>
          {verified ? (
            <span className="text-green mt-1 inline-flex items-center gap-1.5 text-[12.5px] font-semibold">
              <span
                aria-hidden="true"
                className="bg-green inline-block h-2 w-2 rounded-full"
              />
              Verified host · invited you directly
            </span>
          ) : null}
        </header>

        <section className="mt-6 flex flex-col gap-3">
          <h2 className="font-serif text-[27px] font-semibold">
            {event.title}
          </h2>
          <div className="text-ink-soft font-mono text-sm leading-[1.8]">
            <div>{formatDate(event.startsAt)}</div>
            <div>
              {formatTime(event.startsAt)}
              {event.location ? ` · ${event.location}` : ""}
            </div>
            {placesLeft !== null ? (
              <div>
                {placesLeft} of {event.guestCap} places left
              </div>
            ) : null}
          </div>
        </section>

        <section className="border-amber bg-amber-soft mt-5 rounded-r-[10px] border-l-[3px] p-4 text-[14.5px] leading-[1.55]">
          <strong>Why {formatShort(event.rsvpDeadline)}?</strong>{" "}
          {event.whyDeadline}
        </section>

        {closed ? (
          <section className="text-ink-soft mt-6 text-center text-[15px]">
            <p className="text-ink font-medium">RSVPs are now closed</p>
            <p className="mt-1 text-sm">
              The RSVP window has closed — contact {firstName(event.host.name)}{" "}
              directly if your plans change.
            </p>
          </section>
        ) : (
          <div className="mt-6">
            <RsvpPanel slug={event.slug} isFull={full} calendar={calendar} />
          </div>
        )}
      </div>

      <p className="text-ink-soft text-center text-[12.5px]">
        Shareable by link, text, or WhatsApp — no account needed.
      </p>
    </main>
  );
}
