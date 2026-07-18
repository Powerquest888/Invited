import { describe, expect, it } from "vitest";
import {
  InvalidEventTimingError,
  assertRsvpDeadlineBeforeStart,
  isRsvpDeadlineBeforeStart,
} from "../../src/lib/events";

const start = new Date("2026-08-01T19:00:00Z");

describe("RSVP deadline validation", () => {
  it("accepts a deadline strictly before the start", () => {
    const deadline = new Date("2026-07-29T19:00:00Z");
    expect(isRsvpDeadlineBeforeStart(deadline, start)).toBe(true);
    expect(() => assertRsvpDeadlineBeforeStart(deadline, start)).not.toThrow();
  });

  it("rejects a deadline equal to the start (must be strictly before)", () => {
    expect(isRsvpDeadlineBeforeStart(start, start)).toBe(false);
    expect(() => assertRsvpDeadlineBeforeStart(start, start)).toThrow(
      InvalidEventTimingError,
    );
  });

  it("rejects a deadline after the start", () => {
    const deadline = new Date("2026-08-02T19:00:00Z");
    expect(isRsvpDeadlineBeforeStart(deadline, start)).toBe(false);
    expect(() => assertRsvpDeadlineBeforeStart(deadline, start)).toThrow(
      InvalidEventTimingError,
    );
  });
});
