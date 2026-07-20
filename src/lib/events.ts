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

/** True once the RSVP deadline has passed. */
export function isDeadlinePassed(
  rsvpDeadline: Date,
  now: Date = new Date(),
): boolean {
  return now.getTime() >= rsvpDeadline.getTime();
}

/**
 * Human-readable countdown to the RSVP deadline, e.g. "2 days, 3 hours left" or
 * "45 minutes left". Returns "Deadline passed" once it is in the past.
 */
export function formatCountdown(
  rsvpDeadline: Date,
  now: Date = new Date(),
): string {
  const ms = rsvpDeadline.getTime() - now.getTime();
  if (ms <= 0) return "Deadline passed";

  const totalMinutes = Math.floor(ms / (60 * 1000));
  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
  const minutes = totalMinutes % 60;

  const unit = (n: number, name: string) => `${n} ${name}${n === 1 ? "" : "s"}`;

  let parts: string[];
  if (days > 0) parts = [unit(days, "day"), unit(hours, "hour")];
  else if (hours > 0) parts = [unit(hours, "hour"), unit(minutes, "minute")];
  else parts = [unit(minutes, "minute")];

  return `${parts.join(", ")} left`;
}

/** A manual nudge may be sent at most once per 24 hours. */
export const NUDGE_COOLDOWN_MS = 24 * 60 * 60 * 1000;

/** True when a manual nudge is allowed (never nudged, or >24h ago). */
export function canNudge(
  lastNudgeAt: Date | null | undefined,
  now: Date = new Date(),
): boolean {
  if (!lastNudgeAt) return true;
  return now.getTime() - lastNudgeAt.getTime() >= NUDGE_COOLDOWN_MS;
}

/** Whole hours until a nudge is allowed again (0 when allowed now). */
export function hoursUntilNudgeAllowed(
  lastNudgeAt: Date | null | undefined,
  now: Date = new Date(),
): number {
  if (!lastNudgeAt) return 0;
  const remaining = lastNudgeAt.getTime() + NUDGE_COOLDOWN_MS - now.getTime();
  return remaining <= 0 ? 0 : Math.ceil(remaining / (60 * 60 * 1000));
}

interface SummaryEvent {
  title: string;
  startsAt: Date;
  location?: string | null;
}

interface SummaryRsvp {
  guestName: string;
  status: RsvpStatus;
}

/**
 * Plain-text guest-list summary a host can paste into a booking email.
 * Groups guests by status with counts, leading with the confirmed headcount.
 */
export function buildGuestListSummary(
  event: SummaryEvent,
  rsvps: SummaryRsvp[],
): string {
  const when = event.startsAt.toLocaleString("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

  const namesFor = (status: RsvpStatus) =>
    rsvps
      .filter((r) => r.status === status)
      .map((r) => r.guestName)
      .sort((a, b) => a.localeCompare(b));

  const going = namesFor(RsvpStatus.GOING);
  const maybe = namesFor(RsvpStatus.MAYBE);
  const declined = namesFor(RsvpStatus.DECLINED);

  const line = (label: string, names: string[]) =>
    `${label} (${names.length})${names.length ? ": " + names.join(", ") : ""}`;

  return [
    event.title,
    when + (event.location ? ` · ${event.location}` : ""),
    "",
    line("Going", going),
    line("Maybe", maybe),
    line("Can't make it", declined),
  ].join("\n");
}
