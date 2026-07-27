import { NextRequest, NextResponse } from "next/server";
import { requireHostId } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { computeRsvpCounts } from "@/lib/events";
import { generateUniqueSlug } from "@/lib/slug";

export async function GET(req: NextRequest) {
  try {
    const hostId = await requireHostId();
    const events = await prisma.event.findMany({
      where: { hostId },
      include: { rsvps: true },
      orderBy: { startsAt: "asc" },
    });

    const result = events.map((event) => {
      const c = computeRsvpCounts(event.rsvps);
      return {
        id: event.id,
        title: event.title,
        slug: event.slug,
        location: event.location,
        startsAt: event.startsAt,
        endsAt: event.endsAt,
        rsvpDeadline: event.rsvpDeadline,
        guestCap: event.guestCap,
        counts: {
          going: c.going,
          maybe: c.maybe,
          declined: c.declined,
          noResponse: event.rsvps.length === 0 ? 0 : Math.max(0, (event.guestCap ?? event.rsvps.length) - c.responded),
        },
      };
    });

    return NextResponse.json(result);
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const hostId = await requireHostId();
    const body = await req.json();
    const { title, location, startsAt, endsAt, rsvpDeadline, guestCap, whyDeadline } = body;

    if (!title || !location || !startsAt || !endsAt || !rsvpDeadline) {
      return NextResponse.json({ error: "Missing required fields." }, { status: 400 });
    }

    const slug = await generateUniqueSlug(
      async (s) => !!(await prisma.event.findUnique({ where: { slug: s } }))
    );

    const event = await prisma.event.create({
      data: {
        hostId,
        title,
        slug,
        location,
        startsAt: new Date(startsAt),
        endsAt: new Date(endsAt),
        rsvpDeadline: new Date(rsvpDeadline),
        guestCap: guestCap ? parseInt(guestCap) : null,
        whyDeadline: whyDeadline || null,
      },
    });

    return NextResponse.json({ ok: true, id: event.id, slug: event.slug });
  } catch (err) {
    console.error("create event error:", err);
    return NextResponse.json({ error: "Internal server error." }, { status: 500 });
  }
}
