import { prisma } from "@/lib/prisma";

// Twilio's standard opt-out / opt-in keywords for inbound SMS.
const STOP_KEYWORDS = new Set([
  "STOP",
  "STOPALL",
  "UNSUBSCRIBE",
  "CANCEL",
  "END",
  "QUIT",
]);
const START_KEYWORDS = new Set(["START", "YES", "UNSTOP"]);

/**
 * Inbound Twilio SMS webhook. Records opt-out / opt-in so future reminders skip
 * guests who texted STOP (Twilio itself blocks delivery; we mirror the flag so
 * we never attempt the send).
 */
export async function POST(req: Request) {
  const form = await req.formData();
  const from = form.get("From");
  const body = form.get("Body");

  if (typeof from !== "string" || typeof body !== "string") {
    return new Response("Bad Request", { status: 400 });
  }

  const keyword = body.trim().toUpperCase();

  if (STOP_KEYWORDS.has(keyword)) {
    await prisma.rsvp.updateMany({
      where: { guestPhone: from },
      data: { optedOut: true },
    });
  } else if (START_KEYWORDS.has(keyword)) {
    await prisma.rsvp.updateMany({
      where: { guestPhone: from },
      data: { optedOut: false },
    });
  }

  // Empty TwiML response — Twilio sends its own compliance reply.
  return new Response(
    '<?xml version="1.0" encoding="UTF-8"?><Response></Response>',
    {
      headers: { "Content-Type": "text/xml" },
    },
  );
}
