-- AlterTable
ALTER TABLE "patient" ADD COLUMN     "deleted_at" TIMESTAMP(3),
ADD COLUMN     "is_deleted" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "report" ADD COLUMN     "deleted_at" TIMESTAMP(3),
ADD COLUMN     "is_deleted" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "staff" ADD COLUMN     "deleted_at" TIMESTAMP(3),
ADD COLUMN     "is_deleted" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "test" ADD COLUMN     "deleted_at" TIMESTAMP(3),
ADD COLUMN     "is_deleted" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "token" ADD COLUMN     "deleted_at" TIMESTAMP(3),
ADD COLUMN     "is_deleted" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "audit_logs" (
    "id" UUID NOT NULL,
    "user_id" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "entity_type" TEXT NOT NULL,
    "entity_id" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "audit_logs_user_id_idx" ON "audit_logs"("user_id");

-- CreateIndex
CREATE INDEX "audit_logs_entity_type_entity_id_idx" ON "audit_logs"("entity_type", "entity_id");

-- CreateIndex
CREATE INDEX "audit_logs_created_at_idx" ON "audit_logs"("created_at");

-- CreateIndex
CREATE INDEX "patient_is_deleted_idx" ON "patient"("is_deleted");

-- CreateIndex
CREATE INDEX "patient_created_at_idx" ON "patient"("created_at");

-- CreateIndex
CREATE INDEX "report_is_deleted_idx" ON "report"("is_deleted");

-- CreateIndex
CREATE INDEX "staff_is_deleted_idx" ON "staff"("is_deleted");

-- CreateIndex
CREATE INDEX "staff_created_at_idx" ON "staff"("created_at");

-- CreateIndex
CREATE INDEX "test_is_deleted_idx" ON "test"("is_deleted");

-- CreateIndex
CREATE INDEX "test_created_at_idx" ON "test"("created_at");

-- CreateIndex
CREATE INDEX "token_is_deleted_idx" ON "token"("is_deleted");
