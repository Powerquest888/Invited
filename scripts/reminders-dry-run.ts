import { PrismaClient } from "@prisma/client";
import { previewEventReminders } from "../src/lib/reminder-runner";

const prisma = new PrismaClient();

/**
 * Dry-run preview: prints exactly what each reminder kind WOULD send for a
 * sample event, without contacting Twilio or mutating anything.
 *
 * Usage: npm run reminders:dry-run [-- <eventId>]
 * Defaults to the most recently created event (the seeded sample).
 */
async function main() {
  const eventIdArg = process.argv[2];

  const event = eventIdArg
    ? await prisma.event.findUnique({ where: { id: eventIdArg } })
    : await prisma.event.findFirst({ orderBy: { createdAt: "desc" } });

  if (!event) {
    console.error("No event found. Seed the database first: npm run db:seed");
    process.exit(1);
  }

  const lines = await previewEventReminders(event.id);

  console.log(
    `\nDry-run reminder preview for "${event.title}" (/i/${event.slug})\n`,
  );
  for (const line of lines) {
    console.log(`━━ ${line.kind} — ${line.recipients.length} recipient(s)`);
    console.log(`   SMS: ${line.message}  [${line.message.length} chars]`);
    for (const r of line.recipients) {
      console.log(`   → ${r.guestName} (${r.guestPhone})`);
    }
    console.log("");
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
