import { ReminderKind, RsvpSource, RsvpStatus } from "@prisma/client";
import { describe, expect, it } from "vitest";
import {
  type DispatchRsvp,
  isDispatchable,
  MESSAGING_KINDS,
  type ReminderMessageContext,
  renderReminderMessage,
  resolveAutoConversions,
  resolveRecipients,
} from "../../src/lib/reminder-dispatch";

function rsvp(overrides: Partial<DispatchRsvp> & { id: string }): DispatchRsvp {
  return {
    guestName: "Guest",
    guestPhone: "+447700900100",
    status: RsvpStatus.GOING,
    source: RsvpSource.LINK,
    optedOut: false,
    ...overrides,
  };
}

const roster: DispatchRsvp[] = [
  rsvp({ id: "going1", status: RsvpStatus.GOING, guestPhone: "+447700900101" }),
  rsvp({ id: "going2", status: RsvpStatus.GOING, guestPhone: "+447700900102" }),
  rsvp({ id: "maybe1", status: RsvpStatus.MAYBE, guestPhone: "+447700900103" }),
  rsvp({
    id: "maybe2",
    status: RsvpStatus.MAYBE,
    source: RsvpSource.HOST_ADDED,
    guestPhone: "+447700900104",
  }),
  rsvp({
    id: "declined1",
    status: RsvpStatus.DECLINED,
    guestPhone: "+447700900105",
  }),
  rsvp({
    id: "optedout",
    status: RsvpStatus.GOING,
    optedOut: true,
    guestPhone: "+447700900106",
  }),
];

describe("resolveRecipients", () => {
  it("targets MAYBE guests for deadline reminders", () => {
    for (const kind of [
      ReminderKind.DEADLINE_MINUS_2D,
      ReminderKind.DEADLINE_DAY,
      ReminderKind.MAYBE_FINAL_NUDGE,
    ]) {
      const ids = resolveRecipients(kind, roster).map((r) => r.rsvpId);
      expect(ids).toEqual(["maybe1", "maybe2"]);
    }
  });

  it("targets GOING guests for event reminders", () => {
    for (const kind of [
      ReminderKind.EVENT_MINUS_1D,
      ReminderKind.EVENT_MINUS_30M,
    ]) {
      const ids = resolveRecipients(kind, roster).map((r) => r.rsvpId);
      // going1 and going2 only — the opted-out GOING guest is excluded.
      expect(ids).toEqual(["going1", "going2"]);
    }
  });

  it("never includes opted-out guests", () => {
    for (const kind of MESSAGING_KINDS) {
      const phones = resolveRecipients(kind, roster).map((r) => r.guestPhone);
      expect(phones).not.toContain("+447700900106");
    }
  });

  it("returns no recipients for the internal auto-convert job", () => {
    expect(resolveRecipients(ReminderKind.MAYBE_AUTOCONVERT, roster)).toEqual(
      [],
    );
  });
});

describe("renderReminderMessage", () => {
  const ctx: ReminderMessageContext = {
    hostName: "Sarah Ahmed",
    eventTitle: "Team dinner at Dishoom",
    deadlineLabel: "Fri 5 Sep",
    startLabel: "Fri 5 Sep, 19:00",
    link: "https://invited.app/i/abc123",
  };

  it("names the host and stays under 160 chars for every kind", () => {
    for (const kind of MESSAGING_KINDS) {
      const msg = renderReminderMessage(kind, ctx);
      expect(msg).toContain("Sarah Ahmed");
      expect(msg.length).toBeLessThanOrEqual(160);
    }
  });

  it("truncates a very long title to keep the SMS within 160 chars", () => {
    const longTitle = "A".repeat(300);
    const msg = renderReminderMessage(ReminderKind.DEADLINE_MINUS_2D, {
      ...ctx,
      eventTitle: longTitle,
    });
    expect(msg.length).toBeLessThanOrEqual(160);
    expect(msg).toContain("…");
    expect(msg).toContain("Sarah Ahmed");
  });

  it("throws for the internal auto-convert job", () => {
    expect(() =>
      renderReminderMessage(ReminderKind.MAYBE_AUTOCONVERT, ctx),
    ).toThrow();
  });
});

describe("isDispatchable (double-send prevention)", () => {
  const now = new Date("2026-09-05T12:00:00Z");

  it("is true only for pending, due jobs", () => {
    expect(
      isDispatchable(
        { status: "PENDING", scheduledFor: new Date("2026-09-05T11:00:00Z") },
        now,
      ),
    ).toBe(true);
  });

  it("is false for a future job", () => {
    expect(
      isDispatchable(
        { status: "PENDING", scheduledFor: new Date("2026-09-05T13:00:00Z") },
        now,
      ),
    ).toBe(false);
  });

  it("is false for an already-sent job", () => {
    expect(
      isDispatchable(
        { status: "SENT", scheduledFor: new Date("2026-09-05T11:00:00Z") },
        now,
      ),
    ).toBe(false);
  });

  it("is false for a failed job", () => {
    expect(
      isDispatchable(
        { status: "FAILED", scheduledFor: new Date("2026-09-05T11:00:00Z") },
        now,
      ),
    ).toBe(false);
  });
});

describe("resolveAutoConversions", () => {
  it("returns exactly the still-MAYBE rsvp ids", () => {
    expect(resolveAutoConversions(roster).sort()).toEqual(["maybe1", "maybe2"]);
  });

  it("returns nothing when there are no maybes", () => {
    const decided = roster.filter((r) => r.status !== RsvpStatus.MAYBE);
    expect(resolveAutoConversions(decided)).toEqual([]);
  });
});
