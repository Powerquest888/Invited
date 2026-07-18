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
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 p-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Your events</h1>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
            Signed in{session.hostName ? ` as ${session.hostName}` : ""}.
          </p>
        </div>
        <form action={logout}>
          <button
            type="submit"
            className="rounded-full border border-zinc-300 px-4 py-2 text-sm font-medium dark:border-zinc-700"
          >
            Log out
          </button>
        </form>
      </div>

      <Link
        href="/app/new"
        className="inline-flex w-fit items-center rounded-full bg-zinc-900 px-5 py-2.5 text-sm font-medium text-white dark:bg-white dark:text-zinc-900"
      >
        + New event
      </Link>

      {events.length === 0 ? (
        <p className="rounded-lg border border-dashed border-zinc-300 p-8 text-center text-sm text-zinc-500 dark:border-zinc-700">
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
                  className="block rounded-lg border border-zinc-200 p-4 transition-colors hover:border-zinc-400 dark:border-zinc-800 dark:hover:border-zinc-600"
                >
                  <div className="flex items-center justify-between gap-3">
                    <span className="font-medium">{event.title}</span>
                    <span className="text-xs tracking-wide text-zinc-500 uppercase">
                      {event.status}
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
                    {formatDateTime(event.startsAt)}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-zinc-600 dark:text-zinc-400">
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
