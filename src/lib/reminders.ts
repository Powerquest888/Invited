import { ReminderKind, ReminderStatus } from "@prisma/client";

const DAY_MS = 24 * 60 * 60 * 1000;
const MINUTE_MS = 60 * 1000;

/** Minimal event shape needed to plan a reminder schedule. */
export interface ReminderScheduleInput {
  id: string;
  startsAt: Date;
  rsvpDeadline: Date;
}

/** A reminder job row ready to be persisted. */
export interface PlannedReminder {
  eventId: string;
  kind: ReminderKind;
  scheduledFor: Date;
  status: ReminderStatus;
}

/**
 * Compute the reminder jobs that should be created for an event, based on the
 * product's reminder cadence:
 *   - DEADLINE_MINUS_2D : 2 days before the RSVP deadline
 *   - DEADLINE_DAY      : at the RSVP deadline
 *   - MAYBE_FINAL_NUDGE : at the RSVP deadline
 *   - EVENT_MINUS_1D    : 1 day before the event start
 *   - EVENT_MINUS_30M   : 30 minutes before the event start
 *
 * Reminders whose scheduled time is already in the past (relative to `now`)
 * are skipped, so an event created close to its start produces only the
 * reminders that can still fire.
 */
export function computeReminderSchedule(
  event: ReminderScheduleInput,
  now: Date = new Date(),
): PlannedReminder[] {
  const deadline = event.rsvpDeadline.getTime();
  const start = event.startsAt.getTime();

  const candidates: Array<{ kind: ReminderKind; scheduledFor: Date }> = [
    {
      kind: ReminderKind.DEADLINE_MINUS_2D,
      scheduledFor: new Date(deadline - 2 * DAY_MS),
    },
    { kind: ReminderKind.DEADLINE_DAY, scheduledFor: new Date(deadline) },
    { kind: ReminderKind.MAYBE_FINAL_NUDGE, scheduledFor: new Date(deadline) },
    {
      kind: ReminderKind.EVENT_MINUS_1D,
      scheduledFor: new Date(start - DAY_MS),
    },
    {
      kind: ReminderKind.EVENT_MINUS_30M,
      scheduledFor: new Date(start - 30 * MINUTE_MS),
    },
  ];

  return candidates
    .filter((c) => c.scheduledFor.getTime() > now.getTime())
    .map((c) => ({
      eventId: event.id,
      kind: c.kind,
      scheduledFor: c.scheduledFor,
      status: ReminderStatus.PENDING,
    }));
}
