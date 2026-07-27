"use server";

import { RsvpStatus } from "@prisma/client";
import { isEventFull, isRsvpClosed } from "@/lib/events";
import { normalizePhone } from "@/lib/phone";
import { prisma } from "@/lib/prisma";

export interface RsvpActionState {
  ok: boolean;
  error?: string;
  status?: RsvpStatus;
  guestName?: string;
}

const VALID_STATUSES = new Set<string>([
  RsvpStatus.GOING,
  RsvpStatus.MAYBE,
  RsvpStatus.DECLINED,
]);

export async function submitRsvp(
  _prev: RsvpActionState,
  formData: FormData,
): Promise<RsvpActionState> {
  const slug = String(formData.get("slug") ?? "");
  const rawStatus = String(formData.get("status") ?? "");
  const name = String(formData.get("name") ?? "").trim();
  const rawPhone = String(formData.get("phone") ?? "").trim();

  if (!VALID_STATUSES.has(rawStatus)) {
    return { ok: false, error: "Please choose a response." };
  }
  const status = rawStatus as RsvpStatus;

  if (!name) {
    return { ok: false, error: "Please enter your name.", status };
  }

  let phone: string;
  try {
    phone = normalizePhone(rawPhone);
  } catch {
    return {
      ok: false,
      error: "Please enter a valid UK mobile number.",
      status,
    };
  }

  const event = await prisma.event.findUnique({
    where: { slug },
    include: { rsvps: { select: { status: true, guestPhone: true } } },
  });

  if (!event) {
    return { ok: false, error: "This invitation could not be found." };
  }

  if (isRsvpClosed(event.status, event.rsvpDeadline)) {
    return {
      ok: false,
      error: "RSVPs for this event have closed.",
      status,
    };
  }

  // Guest cap only limits new/again "Going" responses. A guest already marked
  // Going can re-confirm; others are blocked once the cap is reached.
  if (status === RsvpStatus.GOING) {
    const goingOthers = event.rsvps.filter(
      (r) => r.status === RsvpStatus.GOING && r.guestPhone !== phone,
    ).length;
    if (isEventFull(goingOthers, event.guestCap)) {
      return {
        ok: false,
        error: "Sorry, this event is now full.",
        status,
      };
    }
  }

  await prisma.rsvp.upsert({
    where: { eventId_guestPhone: { eventId: event.id, guestPhone: phone } },
    update: { guestName: name, status, respondedAt: new Date() },
    create: {
      eventId: event.id,
      guestName: name,
      guestPhone: phone,
      status,
      source: "LINK",
    },
  });

  return { ok: true, status, guestName: name };
}
