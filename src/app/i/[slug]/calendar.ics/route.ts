import { buildEventIcs } from "@/lib/ics";
import { prisma } from "@/lib/prisma";

export async function GET(
  _req: Request,
  ctx: { params: Promise<{ slug: string }> },
) {
  const { slug } = await ctx.params;
  const event = await prisma.event.findUnique({
    where: { slug },
    include: { host: { select: { name: true } } },
  });

  if (!event) {
    return new Response("Not found", { status: 404 });
  }

  const ics = buildEventIcs({
    uid: `${event.slug}@invited`,
    title: event.title,
    startsAt: event.startsAt,
    endsAt: event.endsAt,
    location: event.location,
    hostName: event.host.name,
    whyDeadline: event.whyDeadline,
  });

  return new Response(ics, {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `attachment; filename="${event.slug}.ics"`,
      "Cache-Control": "no-store",
    },
  });
}
