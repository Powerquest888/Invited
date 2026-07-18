-- CreateTable
CREATE TABLE "LoginCodeRequest" (
    "id" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LoginCodeRequest_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "LoginCodeRequest_phone_createdAt_idx" ON "LoginCodeRequest"("phone", "createdAt");
