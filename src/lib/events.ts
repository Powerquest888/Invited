import { RsvpStatus } from "@prisma/client";

/**
 * Thrown when an event's timing is invalid (e.g. the RSVP deadline is not
 * strictly before the event start).
 */
export class InvalidEventTimingError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "InvalidEventTimingError";
  }
}

/** True when the RSVP deadline falls strictly before the event start. */
export function isRsvpDeadlineBeforeStart(
  rsvpDeadline: Date,
  startsAt: Date,
): boolean {
  return rsvpDeadline.getTime() < startsAt.getTime();
}

/**
 * Enforces the product rule that an event's RSVP deadline must be strictly
 * before its start time. Throws {@link InvalidEventTimingError} otherwise.
 */
export function assertRsvpDeadlineBeforeStart(
  rsvpDeadline: Date,
  startsAt: Date,
): void {
  if (!isRsvpDeadlineBeforeStart(rsvpDeadline, startsAt)) {
    throw new InvalidEventTimingError(
      "RSVP deadline must be strictly before the event start time.",
    );
  }
}

/** A tally of RSVP responses for an event. */
export interface RsvpCounts {
  going: number;
  maybe: number;
  declined: number;
  responded: number;
}

/** Count RSVPs by status. */
export function computeRsvpCounts(
  rsvps: Array<{ status: RsvpStatus }>,
): RsvpCounts {
  const counts: RsvpCounts = { going: 0, maybe: 0, declined: 0, responded: 0 };
  for (const { status } of rsvps) {
    counts.responded += 1;
    if (status === RsvpStatus.GOING) counts.going += 1;
    else if (status === RsvpStatus.MAYBE) counts.maybe += 1;
    else if (status === RsvpStatus.DECLINED) counts.declined += 1;
  }
  return counts;
}

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Whole days from `now` until the RSVP deadline (rounded up). Negative when the
 * deadline has already passed, 0 when it is later today.
 */
export function daysUntilDeadline(
  rsvpDeadline: Date,
  now: Date = new Date(),
): number {
  return Math.ceil((rsvpDeadline.getTime() - now.getTime()) / DAY_MS);
}

/** True when the Going count has reached the event's guest cap (if any). */
export function isEventFull(
  goingCount: number,
  guestCap: number | null | undefined,
): boolean {
  return typeof guestCap === "number" && goingCount >= guestCap;
}

/** True when RSVPs are no longer accepted: event not OPEN or past deadline. */
export function isRsvpClosed(
  status: string,
  rsvpDeadline: Date,
  now: Date = new Date(),
): boolean {
  return status !== "OPEN" || now.getTime() > rsvpDeadline.getTime();
}
