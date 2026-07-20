import { ReminderKind, type RsvpSource, RsvpStatus } from "@prisma/client";

const SMS_MAX_LENGTH = 160;

/** Minimal RSVP shape needed to resolve reminder audiences. */
export interface DispatchRsvp {
  id: string;
  guestName: string;
  guestPhone: string;
  status: RsvpStatus;
  source: RsvpSource;
  optedOut: boolean;
}

export interface ReminderRecipient {
  rsvpId: string;
  guestName: string;
  guestPhone: string;
}

/** Reminder kinds that result in an outbound SMS (excludes internal jobs). */
export const MESSAGING_KINDS: ReminderKind[] = [
  ReminderKind.DEADLINE_MINUS_2D,
  ReminderKind.DEADLINE_DAY,
  ReminderKind.MAYBE_FINAL_NUDGE,
  ReminderKind.EVENT_MINUS_1D,
  ReminderKind.EVENT_MINUS_30M,
];

/**
 * Resolve which guests should receive a reminder of the given kind.
 *
 *   - DEADLINE_MINUS_2D / DEADLINE_DAY / MAYBE_FINAL_NUDGE → still-unresolved
 *     guests (status MAYBE). We can only text guests we already know about.
 *   - EVENT_MINUS_1D / EVENT_MINUS_30M → confirmed guests (status GOING).
 *   - MAYBE_AUTOCONVERT → no recipients (internal, no SMS).
 *
 * Opted-out guests are always excluded.
 */
export function resolveRecipients(
  kind: ReminderKind,
  rsvps: DispatchRsvp[],
): ReminderRecipient[] {
  const targetStatus = audienceStatus(kind);
  if (targetStatus === null) return [];

  return rsvps
    .filter((r) => !r.optedOut && r.status === targetStatus)
    .map((r) => ({
      rsvpId: r.id,
      guestName: r.guestName,
      guestPhone: r.guestPhone,
    }));
}

function audienceStatus(kind: ReminderKind): RsvpStatus | null {
  switch (kind) {
    case ReminderKind.DEADLINE_MINUS_2D:
    case ReminderKind.DEADLINE_DAY:
    case ReminderKind.MAYBE_FINAL_NUDGE:
      return RsvpStatus.MAYBE;
    case ReminderKind.EVENT_MINUS_1D:
    case ReminderKind.EVENT_MINUS_30M:
      return RsvpStatus.GOING;
    case ReminderKind.MAYBE_AUTOCONVERT:
      return null;
    default:
      return null;
  }
}

export interface ReminderMessageContext {
  hostName: string;
  eventTitle: string;
  /** Human deadline label, e.g. "Fri 5 Sep". */
  deadlineLabel: string;
  /** Human start label, e.g. "7:00 pm". */
  startLabel: string;
  /** Public invitation link. */
  link: string;
}

/**
 * Render the guest-facing SMS for a reminder kind. Every message names the
 * host and is capped at 160 characters by truncating the event title.
 */
export function renderReminderMessage(
  kind: ReminderKind,
  ctx: ReminderMessageContext,
): string {
  switch (kind) {
    case ReminderKind.DEADLINE_MINUS_2D:
      return fit(
        `${ctx.hostName}'s "`,
        ctx.eventTitle,
        `": please reply by ${ctx.deadlineLabel}. ${ctx.link}`,
      );
    case ReminderKind.DEADLINE_DAY:
      return fit(
        `Today's the RSVP deadline for ${ctx.hostName}'s "`,
        ctx.eventTitle,
        `". Please reply now: ${ctx.link}`,
      );
    case ReminderKind.MAYBE_FINAL_NUDGE:
      return fit(
        `${ctx.hostName} needs a final yes/no for "`,
        ctx.eventTitle,
        `". Reply in 6h or you'll be marked can't-make-it: ${ctx.link}`,
      );
    case ReminderKind.EVENT_MINUS_1D:
      return fit(
        `Tomorrow: ${ctx.hostName}'s "`,
        ctx.eventTitle,
        `" at ${ctx.startLabel}. ${ctx.link}`,
      );
    case ReminderKind.EVENT_MINUS_30M:
      return fit(
        `Starting soon — ${ctx.hostName}'s "`,
        ctx.eventTitle,
        `" at ${ctx.startLabel}. ${ctx.link}`,
      );
    case ReminderKind.MAYBE_AUTOCONVERT:
      throw new Error("MAYBE_AUTOCONVERT does not produce an SMS");
    default:
      throw new Error(`Unknown reminder kind: ${kind}`);
  }
}

/** SMS sent to GOING guests when a host cancels an event (≤160 chars). */
export function renderCancellationMessage(
  hostName: string,
  eventTitle: string,
): string {
  return fit(
    `${hostName} has cancelled "`,
    eventTitle,
    `". Apologies — no need to come along.`,
  );
}

/** Assemble `before + title + after`, truncating the title to fit 160 chars. */
function fit(before: string, title: string, after: string): string {
  const room = SMS_MAX_LENGTH - before.length - after.length;
  let t = title;
  if (t.length > room) {
    t = t.slice(0, Math.max(0, room - 1)).trimEnd() + "…";
  }
  return before + t + after;
}

/** Human-readable deadline label for SMS copy, e.g. "Fri 5 Sep". */
export function formatDeadlineLabel(date: Date): string {
  return date.toLocaleDateString("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
}

/** Human-readable start label for SMS copy, e.g. "Fri 5 Sep, 19:00". */
export function formatStartLabel(date: Date): string {
  return date.toLocaleString("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/** A reminder job is ready to fire when it is pending and due. */
export function isDispatchable(
  job: { status: string; scheduledFor: Date },
  now: Date = new Date(),
): boolean {
  return (
    job.status === "PENDING" && job.scheduledFor.getTime() <= now.getTime()
  );
}

/**
 * Given the RSVPs for an event, return the ids of those that should be
 * auto-converted from MAYBE to DECLINED (run 6h after the final nudge).
 */
export function resolveAutoConversions(rsvps: DispatchRsvp[]): string[] {
  return rsvps.filter((r) => r.status === RsvpStatus.MAYBE).map((r) => r.id);
}
