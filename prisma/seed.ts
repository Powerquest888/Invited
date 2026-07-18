import { PrismaClient, RsvpSource, RsvpStatus } from "@prisma/client";
import { computeReminderSchedule } from "../src/lib/reminders";
import { generateUniqueSlug } from "../src/lib/slug";

const prisma = new PrismaClient();

const DAY_MS = 24 * 60 * 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;

async function main() {
  // Reset sample data so the seed is repeatable.
  await prisma.reminderJob.deleteMany();
  await prisma.rsvp.deleteMany();
  await prisma.event.deleteMany();
  await prisma.host.deleteMany();

  const host = await prisma.host.create({
    data: {
      name: "Sarah Ahmed",
      phone: "+447700900001",
      phoneVerifiedAt: new Date(),
    },
  });

  const now = new Date();
  const startsAt = new Date(now.getTime() + 14 * DAY_MS);
  const rsvpDeadline = new Date(startsAt.getTime() - 3 * DAY_MS);

  const slug = await generateUniqueSlug(async (candidate) => {
    const existing = await prisma.event.findUnique({
      where: { slug: candidate },
    });
    return existing !== null;
  });

  const event = await prisma.event.create({
    data: {
      hostId: host.id,
      title: "Team dinner at Dishoom",
      description: "Celebrating the launch — come hungry.",
      location: "Dishoom, Shoreditch, London",
      startsAt,
      endsAt: new Date(startsAt.getTime() + 3 * HOUR_MS),
      rsvpDeadline,
      whyDeadline: "I need final numbers to confirm the table booking.",
      guestCap: 12,
      slug,
      status: "OPEN",
    },
  });

  const rsvps = [
    {
      guestName: "Priya Patel",
      guestPhone: "+447700900101",
      status: RsvpStatus.GOING,
      source: RsvpSource.LINK,
    },
    {
      guestName: "Tom Nguyen",
      guestPhone: "+447700900102",
      status: RsvpStatus.MAYBE,
      source: RsvpSource.LINK,
    },
    {
      guestName: "Aisha Khan",
      guestPhone: "+447700900103",
      status: RsvpStatus.DECLINED,
      source: RsvpSource.LINK,
    },
    {
      guestName: "Marco Rossi",
      guestPhone: "+447700900104",
      status: RsvpStatus.GOING,
      source: RsvpSource.HOST_ADDED,
    },
  ];

  await prisma.rsvp.createMany({
    data: rsvps.map((r) => ({ ...r, eventId: event.id })),
  });

  const reminders = computeReminderSchedule({
    id: event.id,
    startsAt,
    rsvpDeadline,
  });
  if (reminders.length > 0) {
    await prisma.reminderJob.createMany({ data: reminders });
  }

  console.log(
    `Seeded host "${host.name}", event "${event.title}" (/i/${event.slug}) ` +
      `with ${rsvps.length} RSVPs and ${reminders.length} reminder jobs.`,
  );
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
