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
