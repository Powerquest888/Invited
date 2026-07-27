import { ReminderKind, ReminderStatus } from "@prisma/client";
import { describe, expect, it } from "vitest";
import {
  type ExistingReminderJob,
  computeReminderSchedule,
  planReminderRegeneration,
} from "../../src/lib/reminders";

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

describe("planReminderRegeneration", () => {
  const now = new Date("2026-01-01T00:00:00Z");
  // Moved-later event still comfortably in the future.
  const event = {
    id: "evt_1",
    startsAt: new Date("2026-03-01T19:00:00Z"),
    rsvpDeadline: new Date("2026-02-26T19:00:00Z"),
  };

  it("deletes all pending jobs and recreates the full schedule", () => {
    const existing: ExistingReminderJob[] = [
      {
        id: "j1",
        kind: ReminderKind.DEADLINE_MINUS_2D,
        status: ReminderStatus.PENDING,
      },
      {
        id: "j2",
        kind: ReminderKind.DEADLINE_DAY,
        status: ReminderStatus.PENDING,
      },
      {
        id: "j3",
        kind: ReminderKind.MAYBE_FINAL_NUDGE,
        status: ReminderStatus.PENDING,
      },
      {
        id: "j4",
        kind: ReminderKind.EVENT_MINUS_1D,
        status: ReminderStatus.PENDING,
      },
      {
        id: "j5",
        kind: ReminderKind.EVENT_MINUS_30M,
        status: ReminderStatus.PENDING,
      },
    ];

    const plan = planReminderRegeneration(event, existing, now);

    expect(plan.toDeleteIds.sort()).toEqual(["j1", "j2", "j3", "j4", "j5"]);
    expect(plan.toCreate).toHaveLength(5);
    expect(
      plan.toCreate.every((r) => r.status === ReminderStatus.PENDING),
    ).toBe(true);
  });

  it("never resends an already-sent reminder", () => {
    const existing: ExistingReminderJob[] = [
      {
        id: "sent",
        kind: ReminderKind.DEADLINE_MINUS_2D,
        status: ReminderStatus.SENT,
      },
      {
        id: "pending",
        kind: ReminderKind.EVENT_MINUS_1D,
        status: ReminderStatus.PENDING,
      },
    ];

    const plan = planReminderRegeneration(event, existing, now);

    // The SENT job is preserved (not deleted, not recreated).
    expect(plan.toDeleteIds).toEqual(["pending"]);
    const createdKinds = plan.toCreate.map((r) => r.kind);
    expect(createdKinds).not.toContain(ReminderKind.DEADLINE_MINUS_2D);
    expect(createdKinds).toContain(ReminderKind.EVENT_MINUS_1D);
  });

  it("skips recreated reminders whose new time is already past", () => {
    // Event moved to just 20 minutes out: only the deadline reminders (still
    // ahead) survive; long-lead reminders are skipped.
    const soon = {
      id: "evt_2",
      startsAt: new Date("2026-01-01T00:20:00Z"),
      rsvpDeadline: new Date("2026-01-01T00:10:00Z"),
    };
    const existing: ExistingReminderJob[] = [
      {
        id: "p1",
        kind: ReminderKind.EVENT_MINUS_30M,
        status: ReminderStatus.PENDING,
      },
    ];

    const plan = planReminderRegeneration(soon, existing, now);

    expect(plan.toDeleteIds).toEqual(["p1"]);
    const createdKinds = plan.toCreate.map((r) => r.kind).sort();
    expect(createdKinds).toEqual(
      [ReminderKind.DEADLINE_DAY, ReminderKind.MAYBE_FINAL_NUDGE].sort(),
    );
  });
});
