-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "helpdesk";

-- CreateEnum
CREATE TYPE "helpdesk"."UserRole" AS ENUM ('USER', 'ADMIN');

-- CreateEnum
CREATE TYPE "helpdesk"."TicketStatus" AS ENUM ('OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED');

-- CreateEnum
CREATE TYPE "helpdesk"."TicketPriority" AS ENUM ('LOW', 'MEDIUM', 'HIGH', 'URGENT');

-- CreateEnum
CREATE TYPE "helpdesk"."TicketCategory" AS ENUM ('TECHNICAL', 'ACCOUNT', 'BILLING', 'GENERAL', 'OTHER');

-- CreateEnum
CREATE TYPE "helpdesk"."ActivityEventType" AS ENUM ('TICKET_CREATED', 'TICKET_UPDATED', 'STATUS_CHANGED', 'COMMENT_ADDED', 'TICKET_RESOLVED', 'TICKET_DELETED', 'PRIORITY_CHANGED');

-- CreateTable
CREATE TABLE "helpdesk"."users" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "name" VARCHAR(100) NOT NULL,
    "email" VARCHAR(255) NOT NULL,
    "password_hash" VARCHAR(255) NOT NULL,
    "role" "helpdesk"."UserRole" NOT NULL DEFAULT 'USER',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "helpdesk"."tickets" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" UUID NOT NULL,
    "title" VARCHAR(200) NOT NULL,
    "description" TEXT NOT NULL,
    "category" "helpdesk"."TicketCategory" NOT NULL,
    "priority" "helpdesk"."TicketPriority" NOT NULL DEFAULT 'MEDIUM',
    "status" "helpdesk"."TicketStatus" NOT NULL DEFAULT 'OPEN',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "resolved_at" TIMESTAMPTZ(6),
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "tickets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "helpdesk"."comments" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "ticket_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "message" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "comments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "helpdesk"."activity_logs" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "ticket_id" UUID NOT NULL,
    "actor_id" UUID NOT NULL,
    "event_type" "helpdesk"."ActivityEventType" NOT NULL,
    "metadata" JSONB,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "activity_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "helpdesk"."users"("email");

-- CreateIndex
CREATE INDEX "tickets_user_id_idx" ON "helpdesk"."tickets"("user_id");

-- CreateIndex
CREATE INDEX "tickets_status_idx" ON "helpdesk"."tickets"("status");

-- CreateIndex
CREATE INDEX "tickets_priority_idx" ON "helpdesk"."tickets"("priority");

-- CreateIndex
CREATE INDEX "tickets_category_idx" ON "helpdesk"."tickets"("category");

-- CreateIndex
CREATE INDEX "tickets_created_at_idx" ON "helpdesk"."tickets"("created_at");

-- CreateIndex
CREATE INDEX "tickets_deleted_at_idx" ON "helpdesk"."tickets"("deleted_at");

-- CreateIndex
CREATE INDEX "tickets_user_id_status_idx" ON "helpdesk"."tickets"("user_id", "status");

-- CreateIndex
CREATE INDEX "tickets_user_id_deleted_at_idx" ON "helpdesk"."tickets"("user_id", "deleted_at");

-- CreateIndex
CREATE INDEX "comments_ticket_id_idx" ON "helpdesk"."comments"("ticket_id");

-- CreateIndex
CREATE INDEX "comments_user_id_idx" ON "helpdesk"."comments"("user_id");

-- CreateIndex
CREATE INDEX "comments_ticket_id_created_at_idx" ON "helpdesk"."comments"("ticket_id", "created_at");

-- CreateIndex
CREATE INDEX "activity_logs_ticket_id_idx" ON "helpdesk"."activity_logs"("ticket_id");

-- CreateIndex
CREATE INDEX "activity_logs_actor_id_idx" ON "helpdesk"."activity_logs"("actor_id");

-- CreateIndex
CREATE INDEX "activity_logs_event_type_idx" ON "helpdesk"."activity_logs"("event_type");

-- CreateIndex
CREATE INDEX "activity_logs_ticket_id_created_at_idx" ON "helpdesk"."activity_logs"("ticket_id", "created_at");

-- AddForeignKey
ALTER TABLE "helpdesk"."tickets" ADD CONSTRAINT "tickets_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "helpdesk"."users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "helpdesk"."comments" ADD CONSTRAINT "comments_ticket_id_fkey" FOREIGN KEY ("ticket_id") REFERENCES "helpdesk"."tickets"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "helpdesk"."comments" ADD CONSTRAINT "comments_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "helpdesk"."users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "helpdesk"."activity_logs" ADD CONSTRAINT "activity_logs_ticket_id_fkey" FOREIGN KEY ("ticket_id") REFERENCES "helpdesk"."tickets"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "helpdesk"."activity_logs" ADD CONSTRAINT "activity_logs_actor_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "helpdesk"."users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

