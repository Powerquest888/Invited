import { RsvpStatus } from "@prisma/client";
import { describe, expect, it } from "vitest";
import {
  buildGuestListSummary,
  canNudge,
  formatCountdown,
  hoursUntilNudgeAllowed,
  isDeadlinePassed,
} from "../../src/lib/events";
import { renderCancellationMessage } from "../../src/lib/reminder-dispatch";

const now = new Date("2026-09-01T12:00:00Z");

describe("isDeadlinePassed", () => {
  it("is false before and true at/after the deadline", () => {
    expect(isDeadlinePassed(new Date("2026-09-01T18:00:00Z"), now)).toBe(false);
    expect(isDeadlinePassed(new Date("2026-09-01T12:00:00Z"), now)).toBe(true);
    expect(isDeadlinePassed(new Date("2026-09-01T06:00:00Z"), now)).toBe(true);
  });
});

describe("formatCountdown", () => {
  it("shows days and hours when more than a day remains", () => {
    expect(formatCountdown(new Date("2026-09-03T15:00:00Z"), now)).toBe(
      "2 days, 3 hours left",
    );
  });

  it("shows hours and minutes within a day", () => {
    expect(formatCountdown(new Date("2026-09-01T14:30:00Z"), now)).toBe(
      "2 hours, 30 minutes left",
    );
  });

  it("shows minutes only within an hour, singular grammar", () => {
    expect(formatCountdown(new Date("2026-09-01T12:01:00Z"), now)).toBe(
      "1 minute left",
    );
  });

  it("reports a passed deadline", () => {
    expect(formatCountdown(new Date("2026-09-01T11:00:00Z"), now)).toBe(
      "Deadline passed",
    );
  });
});

describe("nudge rate limit", () => {
  it("allows a nudge when never nudged", () => {
    expect(canNudge(null, now)).toBe(true);
    expect(hoursUntilNudgeAllowed(null, now)).toBe(0);
  });

  it("blocks within 24h and reports hours remaining", () => {
    const twoHoursAgo = new Date(now.getTime() - 2 * 60 * 60 * 1000);
    expect(canNudge(twoHoursAgo, now)).toBe(false);
    expect(hoursUntilNudgeAllowed(twoHoursAgo, now)).toBe(22);
  });

  it("allows again after 24h", () => {
    const dayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    expect(canNudge(dayAgo, now)).toBe(true);
    expect(hoursUntilNudgeAllowed(dayAgo, now)).toBe(0);
  });
});

describe("buildGuestListSummary", () => {
  const event = {
    title: "Team dinner",
    startsAt: new Date("2026-09-05T18:00:00Z"),
    location: "Dishoom",
  };
  const rsvps = [
    { guestName: "Priya", status: RsvpStatus.GOING },
    { guestName: "Aisha", status: RsvpStatus.GOING },
    { guestName: "Tom", status: RsvpStatus.MAYBE },
    { guestName: "Marco", status: RsvpStatus.DECLINED },
  ];

  it("groups names by status with counts, alphabetised", () => {
    const summary = buildGuestListSummary(event, rsvps);
    expect(summary).toContain("Team dinner");
    expect(summary).toContain("Dishoom");
    expect(summary).toContain("Going (2): Aisha, Priya");
    expect(summary).toContain("Maybe (1): Tom");
    expect(summary).toContain("Can't make it (1): Marco");
  });

  it("renders empty groups without a trailing colon", () => {
    const summary = buildGuestListSummary(event, []);
    expect(summary).toContain("Going (0)");
    expect(summary).not.toContain("Going (0):");
  });
});

describe("renderCancellationMessage", () => {
  it("names the host and stays within 160 chars", () => {
    const msg = renderCancellationMessage("Sarah Ahmed", "Team dinner");
    expect(msg).toContain("Sarah Ahmed");
    expect(msg).toContain("cancelled");
    expect(msg.length).toBeLessThanOrEqual(160);
  });
});
