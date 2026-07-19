// Minimal, dependency-free RFC 5545 (iCalendar) builder plus Google/Outlook
// "add to calendar" web link helpers. Everything is pure so it can be unit
// tested without a database or a running server.

export interface CalendarEventInput {
  /** Stable unique id for the VEVENT (e.g. `${slug}@invited`). */
  uid: string;
  title: string;
  startsAt: Date;
  /** Optional; defaults to two hours after the start. */
  endsAt?: Date | null;
  location?: string | null;
  hostName: string;
  whyDeadline?: string | null;
  /** Timestamp used for DTSTAMP; defaults to now. */
  now?: Date;
}

const DEFAULT_DURATION_MS = 2 * 60 * 60 * 1000;

/** Format a Date as an iCalendar UTC timestamp: YYYYMMDDTHHMMSSZ. */
export function formatIcsUtc(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return (
    `${date.getUTCFullYear()}${pad(date.getUTCMonth() + 1)}${pad(
      date.getUTCDate(),
    )}` +
    `T${pad(date.getUTCHours())}${pad(date.getUTCMinutes())}${pad(
      date.getUTCSeconds(),
    )}Z`
  );
}

/** Escape a value for use in an iCalendar text field (RFC 5545 §3.3.11). */
export function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r\n|\n|\r/g, "\\n");
}

/** Fold a content line to 75 octets per RFC 5545 §3.1, using CRLF + space. */
function foldLine(line: string): string {
  if (line.length <= 75) return line;
  const parts: string[] = [];
  let remaining = line;
  parts.push(remaining.slice(0, 75));
  remaining = remaining.slice(75);
  while (remaining.length > 0) {
    parts.push(" " + remaining.slice(0, 74));
    remaining = remaining.slice(74);
  }
  return parts.join("\r\n");
}

function endOf(input: CalendarEventInput): Date {
  return (
    input.endsAt ?? new Date(input.startsAt.getTime() + DEFAULT_DURATION_MS)
  );
}

function description(input: CalendarEventInput): string {
  const lines = [`Invited by ${input.hostName}`];
  if (input.whyDeadline && input.whyDeadline.trim()) {
    lines.push("", input.whyDeadline.trim());
  }
  return lines.join("\n");
}

/** Build a complete VCALENDAR string with two alarms (-P1D and -PT30M). */
export function buildEventIcs(input: CalendarEventInput): string {
  const stamp = input.now ?? new Date();
  const rows: string[] = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Invited//Invited//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${input.uid}`,
    `DTSTAMP:${formatIcsUtc(stamp)}`,
    `DTSTART:${formatIcsUtc(input.startsAt)}`,
    `DTEND:${formatIcsUtc(endOf(input))}`,
    `SUMMARY:${escapeIcsText(input.title)}`,
  ];
  if (input.location && input.location.trim()) {
    rows.push(`LOCATION:${escapeIcsText(input.location)}`);
  }
  rows.push(`DESCRIPTION:${escapeIcsText(description(input))}`);
  for (const trigger of ["-P1D", "-PT30M"]) {
    rows.push(
      "BEGIN:VALARM",
      "ACTION:DISPLAY",
      `DESCRIPTION:${escapeIcsText(input.title)}`,
      `TRIGGER:${trigger}`,
      "END:VALARM",
    );
  }
  rows.push("END:VEVENT", "END:VCALENDAR");

  return rows.map(foldLine).join("\r\n") + "\r\n";
}

/** Google Calendar "add event" template URL. */
export function googleCalendarUrl(input: CalendarEventInput): string {
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: input.title,
    dates: `${formatIcsUtc(input.startsAt)}/${formatIcsUtc(endOf(input))}`,
    details: description(input),
  });
  if (input.location && input.location.trim()) {
    params.set("location", input.location);
  }
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

/** Outlook.com "compose event" deep link URL. */
export function outlookCalendarUrl(input: CalendarEventInput): string {
  const params = new URLSearchParams({
    path: "/calendar/action/compose",
    rru: "addevent",
    subject: input.title,
    startdt: input.startsAt.toISOString(),
    enddt: endOf(input).toISOString(),
    body: description(input),
  });
  if (input.location && input.location.trim()) {
    params.set("location", input.location);
  }
  return `https://outlook.live.com/calendar/0/deeplink/compose?${params.toString()}`;
}
