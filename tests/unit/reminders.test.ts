import { ReminderKind } from "@prisma/client";
import { describe, expect, it } from "vitest";
import { computeReminderSchedule } from "../../src/lib/reminders";

const MINUTE_MS = 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

describe("computeReminderSchedule", () => {
  it("schedules all five reminders for an event comfortably in the future", () => {
    const now = new Date("2026-01-01T00:00:00Z");
    const startsAt = new Date("2026-02-01T19:00:00Z");
    const rsvpDeadline = new Date("2026-01-29T19:00:00Z");

    const schedule = computeReminderSchedule(
      { id: "evt_1", startsAt, rsvpDeadline },
      now,
    );

    expect(schedule).toHaveLength(5);
    expect(schedule.every((r) => r.eventId === "evt_1")).toBe(true);
    expect(schedule.every((r) => r.status === "PENDING")).toBe(true);

    const byKind = new Map(schedule.map((r) => [r.kind, r.scheduledFor]));
    expect(byKind.get(ReminderKind.DEADLINE_MINUS_2D)).toEqual(
      new Date(rsvpDeadline.getTime() - 2 * DAY_MS),
    );
    expect(byKind.get(ReminderKind.DEADLINE_DAY)).toEqual(rsvpDeadline);
    expect(byKind.get(ReminderKind.MAYBE_FINAL_NUDGE)).toEqual(rsvpDeadline);
    expect(byKind.get(ReminderKind.EVENT_MINUS_1D)).toEqual(
      new Date(startsAt.getTime() - DAY_MS),
    );
    expect(byKind.get(ReminderKind.EVENT_MINUS_30M)).toEqual(
      new Date(startsAt.getTime() - 30 * MINUTE_MS),
    );
  });

  it("skips reminders whose time is already past", () => {
    // now sits between DEADLINE_MINUS_2D and the deadline.
    const startsAt = new Date("2026-02-01T19:00:00Z");
    const rsvpDeadline = new Date("2026-01-29T19:00:00Z");
    const now = new Date("2026-01-28T00:00:00Z");

    const schedule = computeReminderSchedule(
      { id: "evt_2", startsAt, rsvpDeadline },
      now,
    );

    const kinds = schedule.map((r) => r.kind);
    expect(kinds).not.toContain(ReminderKind.DEADLINE_MINUS_2D);
    expect(kinds).toContain(ReminderKind.DEADLINE_DAY);
    expect(kinds).toContain(ReminderKind.MAYBE_FINAL_NUDGE);
    expect(kinds).toContain(ReminderKind.EVENT_MINUS_1D);
    expect(kinds).toContain(ReminderKind.EVENT_MINUS_30M);
    expect(
      schedule.every((r) => r.scheduledFor.getTime() > now.getTime()),
    ).toBe(true);
  });

  it("only keeps still-future reminders when the event is created 20 minutes before start", () => {
    const now = new Date("2026-02-01T18:40:00Z");
    const startsAt = new Date("2026-02-01T19:00:00Z");
    // Deadline must be strictly before start; here it is 10 minutes ahead of
    // `now`, so the deadline reminders can still fire but everything with a
    // longer lead time has already elapsed.
    const rsvpDeadline = new Date("2026-02-01T18:50:00Z");

    const schedule = computeReminderSchedule(
      { id: "evt_3", startsAt, rsvpDeadline },
      now,
    );

    const kinds = schedule.map((r) => r.kind).sort();
    // Past: DEADLINE_MINUS_2D, EVENT_MINUS_1D, EVENT_MINUS_30M (18:30).
    // Future: DEADLINE_DAY and MAYBE_FINAL_NUDGE (both at 18:50).
    expect(kinds).toEqual(
      [ReminderKind.DEADLINE_DAY, ReminderKind.MAYBE_FINAL_NUDGE].sort(),
    );
    expect(
      schedule.every((r) => r.scheduledFor.getTime() > now.getTime()),
    ).toBe(true);
  });

  it("returns no reminders once every scheduled time has elapsed", () => {
    const startsAt = new Date("2026-02-01T19:00:00Z");
    const rsvpDeadline = new Date("2026-02-01T18:50:00Z");
    // now is after the event start, so nothing is left to send.
    const now = new Date("2026-02-01T19:05:00Z");

    const schedule = computeReminderSchedule(
      { id: "evt_4", startsAt, rsvpDeadline },
      now,
    );

    expect(schedule).toHaveLength(0);
  });
});
