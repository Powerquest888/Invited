"use server";

import {
  ReminderKind,
  ReminderStatus,
  RsvpChangeSource,
  RsvpSource,
  RsvpStatus,
} from "@prisma/client";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireHostId } from "@/lib/auth";
import {
  canNudge,
  hoursUntilNudgeAllowed,
  isRsvpDeadlineBeforeStart,
} from "@/lib/events";
import { InvalidPhoneError, normalizePhone } from "@/lib/phone";
import { prisma } from "@/lib/prisma";
import { renderCancellationMessage } from "@/lib/reminder-dispatch";
import {
  computeReminderSchedule,
  planReminderRegeneration,
} from "@/lib/reminders";
import { generateUniqueSlug } from "@/lib/slug";
import { sendReminderSms } from "@/lib/twilio";

export interface EventFormState {
  error?: string;
}

function parseDate(value: FormDataEntryValue | null): Date | null {
  const raw = String(value ?? "").trim();
  if (!raw) return null;
  const date = new Date(raw);
  return Number.isNaN(date.getTime()) ? null : date;
}

async function slugExists(slug: string): Promise<boolean> {
  const existing = await prisma.event.findUnique({ where: { slug } });
  return existing !== null;
}

export async function createEvent(
  _prev: EventFormState,
  formData: FormData,
): Promise<EventFormState> {
  const hostId = await requireHostId();

  const title = String(formData.get("title") ?? "").trim();
  const location = String(formData.get("location") ?? "").trim();
  const whyDeadline = String(formData.get("whyDeadline") ?? "").trim();
  const startsAt = parseDate(formData.get("startsAt"));
  const rsvpDeadline = parseDate(formData.get("rsvpDeadline"));

  const guestCapRaw = String(formData.get("guestCap") ?? "").trim();
  let guestCap: number | null = null;
  if (guestCapRaw) {
    const parsed = Number(guestCapRaw);
    if (!Number.isInteger(parsed) || parsed < 1) {
      return { error: "Guest cap must be a whole number of 1 or more." };
    }
    guestCap = parsed;
  }

  if (!title) return { error: "Please enter an event title." };
  if (!whyDeadline)
    return { error: "Please explain why the deadline matters." };
  if (!startsAt) return { error: "Please enter a valid start date and time." };
  if (!rsvpDeadline) return { error: "Please enter a valid RSVP deadline." };
  if (!isRsvpDeadlineBeforeStart(rsvpDeadline, startsAt)) {
    return { error: "The RSVP deadline must be before the event start." };
  }

  const slug = await generateUniqueSlug(slugExists);

  const event = await prisma.event.create({
    data: {
      hostId,
      title,
      location: location || null,
      startsAt,
      rsvpDeadline,
      whyDeadline,
      guestCap,
      slug,
      status: "OPEN",
    },
  });

  const reminders = computeReminderSchedule({
    id: event.id,
    startsAt,
    rsvpDeadline,
  });
  if (reminders.length > 0) {
    await prisma.reminderJob.createMany({ data: reminders });
  }

  revalidatePath("/app");
  redirect(`/app/events/${event.id}`);
}

/** Load an event that belongs to the current host, or redirect away. */
async function requireOwnedEvent(eventId: string) {
  const hostId = await requireHostId();
  const event = await prisma.event.findUnique({ where: { id: eventId } });
  if (!event || event.hostId !== hostId) {
    redirect("/app");
  }
  return event;
}

export async function closeRsvps(formData: FormData): Promise<void> {
  const eventId = String(formData.get("eventId") ?? "");
  const event = await requireOwnedEvent(eventId);

  await prisma.event.update({
    where: { id: event.id },
    data: { status: "CLOSED" },
  });

  revalidatePath(`/app/events/${event.id}`);
  revalidatePath("/app");
}

export async function updateEventTimes(
  _prev: EventFormState,
  formData: FormData,
): Promise<EventFormState> {
  const eventId = String(formData.get("eventId") ?? "");
  const event = await requireOwnedEvent(eventId);

  const startsAt = parseDate(formData.get("startsAt"));
  const rsvpDeadline = parseDate(formData.get("rsvpDeadline"));

  if (!startsAt) return { error: "Please enter a valid start date and time." };
  if (!rsvpDeadline) return { error: "Please enter a valid RSVP deadline." };
  if (!isRsvpDeadlineBeforeStart(rsvpDeadline, startsAt)) {
    return { error: "The RSVP deadline must be before the event start." };
  }

  const existing = await prisma.reminderJob.findMany({
    where: { eventId: event.id },
    select: { id: true, kind: true, status: true },
  });

  const plan = planReminderRegeneration(
    { id: event.id, startsAt, rsvpDeadline },
    existing,
  );

  await prisma.$transaction([
    prisma.event.update({
      where: { id: event.id },
      data: { startsAt, rsvpDeadline },
    }),
    prisma.reminderJob.deleteMany({
      where: { id: { in: plan.toDeleteIds } },
    }),
    ...(plan.toCreate.length > 0
      ? [prisma.reminderJob.createMany({ data: plan.toCreate })]
      : []),
  ]);

  revalidatePath(`/app/events/${event.id}`);
  revalidatePath("/app");
  return {};
}

/**
 * Add an expected guest by hand (name + phone) as a HOST_ADDED entry with
 * status MAYBE, so reminder nudges reach people who never opened the link.
 */
export async function addManualGuest(
  _prev: EventFormState,
  formData: FormData,
): Promise<EventFormState> {
  const eventId = String(formData.get("eventId") ?? "");
  const event = await requireOwnedEvent(eventId);

  const guestName = String(formData.get("guestName") ?? "").trim();
  const phoneRaw = String(formData.get("guestPhone") ?? "").trim();

  if (!guestName) return { error: "Please enter the guest's name." };

  let guestPhone: string;
  try {
    guestPhone = normalizePhone(phoneRaw);
  } catch (err) {
    if (err instanceof InvalidPhoneError) {
      return { error: "Please enter a valid UK mobile number." };
    }
    throw err;
  }

  const existing = await prisma.rsvp.findUnique({
    where: { eventId_guestPhone: { eventId: event.id, guestPhone } },
  });
  if (existing) {
    return { error: "That number is already on the guest list." };
  }

  await prisma.rsvp.create({
    data: {
      eventId: event.id,
      guestName,
      guestPhone,
      status: RsvpStatus.MAYBE,
      source: RsvpSource.HOST_ADDED,
      statusSource: RsvpChangeSource.HOST,
    },
  });

  revalidatePath(`/app/events/${event.id}`);
  return {};
}

/**
 * Queue an immediate reminder to non-responders (still-Maybe guests). The next
 * cron dispatch sends it. Rate-limited to once per 24h per event.
 */
export async function nudgeNonResponders(
  _prev: EventFormState,
  formData: FormData,
): Promise<EventFormState> {
  const eventId = String(formData.get("eventId") ?? "");
  const event = await requireOwnedEvent(eventId);

  if (!canNudge(event.lastNudgeAt)) {
    const hours = hoursUntilNudgeAllowed(event.lastNudgeAt);
    return {
      error: `You can nudge again in about ${hours} hour${hours === 1 ? "" : "s"}.`,
    };
  }

  const now = new Date();
  await prisma.$transaction([
    prisma.reminderJob.create({
      data: {
        eventId: event.id,
        kind: ReminderKind.DEADLINE_DAY,
        scheduledFor: now,
        status: ReminderStatus.PENDING,
      },
    }),
    prisma.event.update({
      where: { id: event.id },
      data: { lastNudgeAt: now },
    }),
  ]);

  revalidatePath(`/app/events/${event.id}`);
  return {};
}

export async function reopenRsvps(formData: FormData): Promise<void> {
  const eventId = String(formData.get("eventId") ?? "");
  const event = await requireOwnedEvent(eventId);

  if (event.status === "CLOSED") {
    await prisma.event.update({
      where: { id: event.id },
      data: { status: "OPEN" },
    });
    revalidatePath(`/app/events/${event.id}`);
    revalidatePath("/app");
  }
}

/**
 * Cancel an event: mark CANCELLED, skip its pending reminders, and text the
 * GOING guests so they know not to come.
 */
export async function cancelEvent(formData: FormData): Promise<void> {
  const eventId = String(formData.get("eventId") ?? "");
  const event = await requireOwnedEvent(eventId);
  if (event.status === "CANCELLED") return;

  const host = await prisma.host.findUnique({
    where: { id: event.hostId },
    select: { name: true },
  });
  const going = await prisma.rsvp.findMany({
    where: { eventId: event.id, status: RsvpStatus.GOING, optedOut: false },
    select: { guestPhone: true },
  });

  await prisma.$transaction([
    prisma.event.update({
      where: { id: event.id },
      data: { status: "CANCELLED" },
    }),
    prisma.reminderJob.updateMany({
      where: { eventId: event.id, status: ReminderStatus.PENDING },
      data: { status: ReminderStatus.SKIPPED },
    }),
  ]);

  const message = renderCancellationMessage(
    host?.name ?? "Your host",
    event.title,
  );
  await Promise.allSettled(
    going.map((g) => sendReminderSms(g.guestPhone, message)),
  );

  revalidatePath(`/app/events/${event.id}`);
  revalidatePath("/app");
}
