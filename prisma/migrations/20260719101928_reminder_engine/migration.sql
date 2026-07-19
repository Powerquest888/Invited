-- CreateEnum
CREATE TYPE "RsvpChangeSource" AS ENUM ('GUEST', 'HOST', 'SYSTEM');

-- AlterEnum
ALTER TYPE "ReminderKind" ADD VALUE 'MAYBE_AUTOCONVERT';

-- AlterTable
ALTER TABLE "ReminderJob" ADD COLUMN     "error" TEXT;

-- AlterTable
ALTER TABLE "Rsvp" ADD COLUMN     "optedOut" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "statusSource" "RsvpChangeSource" NOT NULL DEFAULT 'GUEST';
