import ICAL from "ical.js";
import { describe, expect, it } from "vitest";
import {
  buildEventIcs,
  type CalendarEventInput,
  escapeIcsText,
  formatIcsUtc,
  googleCalendarUrl,
  outlookCalendarUrl,
} from "../../src/lib/ics";

const baseInput: CalendarEventInput = {
  uid: "team-dinner@invited",
  title: "Team dinner",
  startsAt: new Date("2026-07-18T18:00:00Z"),
  endsAt: new Date("2026-07-18T21:00:00Z"),
  location: "The Bistro, London",
  hostName: "Sarah Ahmed",
  whyDeadline: "I need final numbers to confirm the booking.",
  now: new Date("2026-07-01T09:00:00Z"),
};

function parseVevent(ics: string) {
  const comp = new ICAL.Component(ICAL.parse(ics));
  const vevent = comp.getFirstSubcomponent("vevent");
  if (!vevent) throw new Error("no VEVENT");
  return vevent;
}

describe("buildEventIcs", () => {
  it("produces a VCALENDAR that a real parser accepts", () => {
    const ics = buildEventIcs(baseInput);
    const comp = new ICAL.Component(ICAL.parse(ics));

    expect(comp.name).toBe("vcalendar");
    expect(comp.getFirstPropertyValue("version")).toBe("2.0");

    const vevent = comp.getFirstSubcomponent("vevent");
    expect(vevent).not.toBeNull();
    expect(vevent?.getFirstPropertyValue("summary")).toBe("Team dinner");
    expect(vevent?.getFirstPropertyValue("uid")).toBe("team-dinner@invited");
    expect(vevent?.getFirstPropertyValue("location")).toBe(
      "The Bistro, London",
    );
  });

  it("includes 'Invited by [host]' and the whyDeadline message in DESCRIPTION", () => {
    const description = parseVevent(buildEventIcs(baseInput))
      .getFirstPropertyValue("description")
      ?.toString();

    expect(description).toContain("Invited by Sarah Ahmed");
    expect(description).toContain(
      "I need final numbers to confirm the booking.",
    );
  });

  it("emits exactly two VALARMs at -P1D and -PT30M", () => {
    const alarms = parseVevent(buildEventIcs(baseInput)).getAllSubcomponents(
      "valarm",
    );
    expect(alarms).toHaveLength(2);

    const triggers = alarms.map((a) =>
      a.getFirstPropertyValue("trigger")?.toString(),
    );
    expect(triggers).toContain("-P1D");
    expect(triggers).toContain("-PT30M");
  });

  it("defaults DTEND to two hours after the start when endsAt is missing", () => {
    const vevent = parseVevent(buildEventIcs({ ...baseInput, endsAt: null }));
    expect(vevent.getFirstPropertyValue("dtend")?.toString()).toBe(
      "2026-07-18T20:00:00Z",
    );
  });

  it("emits CRLF line endings", () => {
    expect(buildEventIcs(baseInput)).toContain("\r\n");
  });

  it("writes DTSTART/DTEND as UTC for an event created in Europe/London", () => {
    // 19:00 during British Summer Time (+01:00) is 18:00 UTC.
    const londonSummer: CalendarEventInput = {
      ...baseInput,
      startsAt: new Date("2026-07-18T19:00:00+01:00"),
      endsAt: new Date("2026-07-18T22:00:00+01:00"),
    };
    const ics = buildEventIcs(londonSummer);

    expect(ics).toContain("DTSTART:20260718T180000Z");
    expect(ics).toContain("DTEND:20260718T210000Z");

    // A parser reading the file in UTC recovers the same instants.
    const vevent = parseVevent(ics);
    expect(vevent.getFirstPropertyValue("dtstart")?.toString()).toBe(
      "2026-07-18T18:00:00Z",
    );
  });
});

describe("formatIcsUtc / escapeIcsText", () => {
  it("formats a UTC timestamp", () => {
    expect(formatIcsUtc(new Date("2026-01-05T07:03:09Z"))).toBe(
      "20260105T070309Z",
    );
  });

  it("escapes commas, semicolons, backslashes and newlines", () => {
    expect(escapeIcsText("a, b; c\\d\ne")).toBe("a\\, b\\; c\\\\d\\ne");
  });
});

describe("calendar web links", () => {
  it("builds a Google Calendar template URL with UTC dates", () => {
    const url = new URL(googleCalendarUrl(baseInput));
    expect(url.origin + url.pathname).toBe(
      "https://calendar.google.com/calendar/render",
    );
    expect(url.searchParams.get("text")).toBe("Team dinner");
    expect(url.searchParams.get("dates")).toBe(
      "20260718T180000Z/20260718T210000Z",
    );
    expect(url.searchParams.get("location")).toBe("The Bistro, London");
    expect(url.searchParams.get("details")).toContain("Invited by Sarah Ahmed");
  });

  it("builds an Outlook compose URL with ISO dates", () => {
    const url = new URL(outlookCalendarUrl(baseInput));
    expect(url.hostname).toBe("outlook.live.com");
    expect(url.searchParams.get("subject")).toBe("Team dinner");
    expect(url.searchParams.get("startdt")).toBe("2026-07-18T18:00:00.000Z");
    expect(url.searchParams.get("enddt")).toBe("2026-07-18T21:00:00.000Z");
  });
});
