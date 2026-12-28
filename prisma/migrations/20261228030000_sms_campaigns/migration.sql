-- CreateEnum
CREATE TYPE "sms_campaign_status" AS ENUM ('draft', 'running', 'paused', 'completed', 'canceled');

-- CreateEnum
CREATE TYPE "sms_dispatch_status" AS ENUM ('pending', 'sent', 'delivered', 'failed', 'opted_out');

-- CreateTable
CREATE TABLE "sms_campaigns" (
    "id" TEXT NOT NULL,
    "cabinet_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "status" "sms_campaign_status" NOT NULL DEFAULT 'draft',
    "idempotency_key" TEXT NOT NULL,
    "segments" INTEGER NOT NULL,
    "total_recipients" INTEGER NOT NULL,
    "estimated_cost_cents" INTEGER NOT NULL,
    "started_at" TIMESTAMP(3),
    "completed_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "sms_campaigns_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sms_dispatch_logs" (
    "id" TEXT NOT NULL,
    "campaign_id" TEXT NOT NULL,
    "phone_e164" TEXT NOT NULL,
    "idempotency_key" TEXT NOT NULL,
    "status" "sms_dispatch_status" NOT NULL DEFAULT 'pending',
    "provider" TEXT,
    "provider_message_id" TEXT,
    "estimated_cost_cents" INTEGER NOT NULL,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "next_attempt_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "locked_by" TEXT,
    "locked_until" TIMESTAMP(3),
    "sending_at" TIMESTAMP(3),
    "last_error_code" TEXT,
    "sent_at" TIMESTAMP(3),
    "delivered_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "sms_dispatch_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sms_opt_outs" (
    "id" TEXT NOT NULL,
    "phone_e164" TEXT NOT NULL,
    "source" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sms_opt_outs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "sms_campaigns_idempotency_key_key" ON "sms_campaigns"("idempotency_key");

-- CreateIndex
CREATE INDEX "sms_campaigns_cabinet_id_created_at_idx" ON "sms_campaigns"("cabinet_id", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "sms_dispatch_logs_idempotency_key_key" ON "sms_dispatch_logs"("idempotency_key");

-- CreateIndex
CREATE INDEX "sms_dispatch_logs_status_next_attempt_at_idx" ON "sms_dispatch_logs"("status", "next_attempt_at");

-- CreateIndex
CREATE INDEX "sms_dispatch_logs_provider_message_id_idx" ON "sms_dispatch_logs"("provider_message_id");

-- CreateIndex
CREATE INDEX "sms_dispatch_logs_phone_e164_idx" ON "sms_dispatch_logs"("phone_e164");

-- CreateIndex
CREATE UNIQUE INDEX "sms_dispatch_logs_campaign_id_phone_e164_key" ON "sms_dispatch_logs"("campaign_id", "phone_e164");

-- CreateIndex
CREATE UNIQUE INDEX "sms_opt_outs_phone_e164_key" ON "sms_opt_outs"("phone_e164");

-- AddForeignKey
ALTER TABLE "sms_campaigns" ADD CONSTRAINT "sms_campaigns_cabinet_id_fkey" FOREIGN KEY ("cabinet_id") REFERENCES "Cabinet"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sms_dispatch_logs" ADD CONSTRAINT "sms_dispatch_logs_campaign_id_fkey" FOREIGN KEY ("campaign_id") REFERENCES "sms_campaigns"("id") ON DELETE CASCADE ON UPDATE CASCADE;

