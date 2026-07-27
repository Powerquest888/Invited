import Link from "next/link";
import { logout } from "@/app/login/actions";
import { getSession } from "@/lib/auth";
import {
  computeRsvpCounts,
  daysUntilDeadline,
  isEventFull,
} from "@/lib/events";
import { prisma } from "@/lib/prisma";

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

function deadlineLabel(deadline: Date, status: string): string {
  if (status !== "OPEN") return "RSVPs closed";
  const days = daysUntilDeadline(deadline);
  if (days < 0) return "Deadline passed";
  if (days === 0) return "Deadline today";
  if (days === 1) return "1 day left";
  return `${days} days left`;
}

export default async function AppHome() {
  const session = await getSession();

  const events = await prisma.event.findMany({
    where: { hostId: session.hostId },
    orderBy: { startsAt: "asc" },
    include: { rsvps: { select: { status: true } } },
  });

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-5 py-8">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="font-serif text-[32px] font-semibold tracking-[-0.01em]">
            Your events
          </h1>
          <p className="text-ink-soft mt-1 text-sm">
            Signed in{session.hostName ? ` as ${session.hostName}` : ""}.
          </p>
        </div>
        <form action={logout}>
          <button type="submit" className="btn btn-ghost !px-4 !py-2 !text-sm">
            Log out
          </button>
        </form>
      </div>

      <Link href="/app/new" className="btn w-fit">
        + New event
      </Link>

      {events.length === 0 ? (
        <p className="border-line text-ink-soft rounded-[14px] border border-dashed p-8 text-center text-sm">
          No events yet. Create your first one to start collecting RSVPs.
        </p>
      ) : (
        <ul className="flex flex-col gap-3">
          {events.map((event) => {
            const counts = computeRsvpCounts(event.rsvps);
            const full = isEventFull(counts.going, event.guestCap);
            return (
              <li key={event.id}>
                <Link
                  href={`/app/events/${event.id}`}
                  className="card hover:border-ink block p-[18px] transition-colors"
                >
                  <div className="flex items-center justify-between gap-3">
                    <span className="font-serif text-[20px] font-semibold">
                      {event.title}
                    </span>
                    <span className="text-ink-soft text-xs tracking-wide uppercase">
                      {event.status}
                    </span>
                  </div>
                  <p className="text-ink-soft mt-1 font-mono text-[12.5px]">
                    {formatDateTime(event.startsAt)}
                  </p>
                  <div className="text-ink-soft mt-2 flex flex-wrap gap-x-4 gap-y-1 font-mono text-[12.5px]">
                    <span>
                      Going {counts.going}
                      {event.guestCap ? `/${event.guestCap}` : ""}
                      {full ? " · full" : ""}
                    </span>
                    <span>
                      {deadlineLabel(event.rsvpDeadline, event.status)}
                    </span>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
}
