import {
  type Prisma,
  ReminderKind,
  ReminderStatus,
  RsvpChangeSource,
  RsvpStatus,
} from "@prisma/client";
import { prisma } from "./prisma";
import {
  formatDeadlineLabel,
  formatStartLabel,
  MESSAGING_KINDS,
  renderReminderMessage,
  resolveAutoConversions,
  resolveRecipients,
} from "./reminder-dispatch";
import { sendReminderSms } from "./twilio";

const SIX_HOURS_MS = 6 * 60 * 60 * 1000;
const BATCH_SIZE = 100;

function invitationLink(slug: string): string {
  const base = process.env.APP_BASE_URL ?? "http://localhost:3000";
  return `${base}/i/${slug}`;
}

type JobWithEvent = Prisma.ReminderJobGetPayload<{
  include: { event: { include: { host: true; rsvps: true } } };
}>;

function messageContext(job: JobWithEvent) {
  return {
    hostName: job.event.host.name,
    eventTitle: job.event.title,
    deadlineLabel: formatDeadlineLabel(job.event.rsvpDeadline),
    startLabel: formatStartLabel(job.event.startsAt),
    link: invitationLink(job.event.slug),
  };
}

export interface JobOutcome {
  jobId: string;
  kind: ReminderKind;
  eventId: string;
  recipients: number;
  messages: string[];
  status: ReminderStatus;
  autoConverted?: number;
  error?: string;
}

export interface DispatchResult {
  dryRun: boolean;
  processedJobs: number;
  sent: number;
  failed: number;
  autoConverted: number;
  outcomes: JobOutcome[];
}

/**
 * Fetch due PENDING jobs and fire them. Uses `SELECT … FOR UPDATE SKIP LOCKED`
 * plus an immediate status flip so two concurrent dispatch runs never send the
 * same reminder twice. In `dryRun` mode nothing is claimed, sent, or mutated —
 * it only reports what would happen.
 */
export async function dispatchDueReminders(
  opts: { now?: Date; dryRun?: boolean } = {},
): Promise<DispatchResult> {
  const now = opts.now ?? new Date();
  const dryRun = opts.dryRun ?? false;

  const jobIds = await claimDueJobIds(now, dryRun);

  const jobs = await prisma.reminderJob.findMany({
    where: { id: { in: jobIds } },
    include: { event: { include: { host: true, rsvps: true } } },
  });

  const outcomes: JobOutcome[] = [];
  for (const job of jobs) {
    outcomes.push(await runJob(job, now, dryRun));
  }

  return {
    dryRun,
    processedJobs: outcomes.length,
    sent: outcomes.filter((o) => o.status === ReminderStatus.SENT).length,
    failed: outcomes.filter((o) => o.status === ReminderStatus.FAILED).length,
    autoConverted: outcomes.reduce((n, o) => n + (o.autoConverted ?? 0), 0),
    outcomes,
  };
}

async function claimDueJobIds(now: Date, dryRun: boolean): Promise<string[]> {
  if (dryRun) {
    const due = await prisma.reminderJob.findMany({
      where: { status: ReminderStatus.PENDING, scheduledFor: { lte: now } },
      select: { id: true },
      orderBy: { scheduledFor: "asc" },
      take: BATCH_SIZE,
    });
    return due.map((j) => j.id);
  }

  return prisma.$transaction(async (tx) => {
    const rows = await tx.$queryRaw<{ id: string }[]>`
      SELECT id FROM "ReminderJob"
      WHERE status = 'PENDING' AND "scheduledFor" <= ${now}
      ORDER BY "scheduledFor" ASC
      FOR UPDATE SKIP LOCKED
      LIMIT ${BATCH_SIZE}`;
    const ids = rows.map((r) => r.id);
    if (ids.length > 0) {
      await tx.reminderJob.updateMany({
        where: { id: { in: ids } },
        data: { status: ReminderStatus.SENT, sentAt: now, error: null },
      });
    }
    return ids;
  });
}

async function runJob(
  job: JobWithEvent,
  now: Date,
  dryRun: boolean,
): Promise<JobOutcome> {
  if (job.kind === ReminderKind.MAYBE_AUTOCONVERT) {
    return runAutoConvert(job, dryRun);
  }

  const recipients = resolveRecipients(job.kind, job.event.rsvps);
  const ctx = messageContext(job);
  const messages = recipients.map(() => renderReminderMessage(job.kind, ctx));

  if (dryRun) {
    return {
      jobId: job.id,
      kind: job.kind,
      eventId: job.eventId,
      recipients: recipients.length,
      messages,
      status: ReminderStatus.PENDING,
    };
  }

  const errors: string[] = [];
  for (const recipient of recipients) {
    try {
      await sendReminderSms(
        recipient.guestPhone,
        renderReminderMessage(job.kind, ctx),
      );
    } catch (err) {
      errors.push(`${recipient.guestPhone}: ${(err as Error).message}`);
    }
  }

  if (job.kind === ReminderKind.MAYBE_FINAL_NUDGE) {
    await scheduleAutoConvert(job, now);
  }

  if (errors.length > 0) {
    const error = errors.join("; ");
    await prisma.reminderJob.update({
      where: { id: job.id },
      data: { status: ReminderStatus.FAILED, error },
    });
    return {
      jobId: job.id,
      kind: job.kind,
      eventId: job.eventId,
      recipients: recipients.length,
      messages,
      status: ReminderStatus.FAILED,
      error,
    };
  }

  return {
    jobId: job.id,
    kind: job.kind,
    eventId: job.eventId,
    recipients: recipients.length,
    messages,
    status: ReminderStatus.SENT,
  };
}

async function runAutoConvert(
  job: JobWithEvent,
  dryRun: boolean,
): Promise<JobOutcome> {
  const ids = resolveAutoConversions(job.event.rsvps);

  if (!dryRun && ids.length > 0) {
    await prisma.rsvp.updateMany({
      where: { id: { in: ids } },
      data: {
        status: RsvpStatus.DECLINED,
        statusSource: RsvpChangeSource.SYSTEM,
      },
    });
  }

  return {
    jobId: job.id,
    kind: job.kind,
    eventId: job.eventId,
    recipients: 0,
    messages: [],
    status: dryRun ? ReminderStatus.PENDING : ReminderStatus.SENT,
    autoConverted: ids.length,
  };
}

async function scheduleAutoConvert(
  job: JobWithEvent,
  now: Date,
): Promise<void> {
  const existing = await prisma.reminderJob.findFirst({
    where: { eventId: job.eventId, kind: ReminderKind.MAYBE_AUTOCONVERT },
  });
  if (existing) return;

  const scheduledFor = new Date(
    job.event.rsvpDeadline.getTime() + SIX_HOURS_MS,
  );
  await prisma.reminderJob.create({
    data: {
      eventId: job.eventId,
      kind: ReminderKind.MAYBE_AUTOCONVERT,
      scheduledFor: scheduledFor.getTime() > now.getTime() ? scheduledFor : now,
      status: ReminderStatus.PENDING,
    },
  });
}

export interface ReminderPreviewLine {
  kind: ReminderKind;
  recipients: { guestName: string; guestPhone: string }[];
  message: string;
}

/**
 * Preview every reminder kind for a single event, regardless of scheduled
 * time — used by the dry-run CLI so a host can see exactly what would be sent.
 */
export async function previewEventReminders(
  eventId: string,
): Promise<ReminderPreviewLine[]> {
  const event = await prisma.event.findUnique({
    where: { id: eventId },
    include: { host: true, rsvps: true },
  });
  if (!event) throw new Error(`Event ${eventId} not found`);

  const ctx = {
    hostName: event.host.name,
    eventTitle: event.title,
    deadlineLabel: formatDeadlineLabel(event.rsvpDeadline),
    startLabel: formatStartLabel(event.startsAt),
    link: invitationLink(event.slug),
  };

  return MESSAGING_KINDS.map((kind) => ({
    kind,
    recipients: resolveRecipients(kind, event.rsvps).map((r) => ({
      guestName: r.guestName,
      guestPhone: r.guestPhone,
    })),
    message: renderReminderMessage(kind, ctx),
  }));
}
