/*
  Warnings:

  - The `status` column on the `report` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The `status` column on the `token` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The `status` column on the `token_test` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - Changed the type of `status` on the `report_result` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.
  - Made the column `male_from` on table `test` required. This step will fail if there are existing NULL values in that column.
  - Made the column `male_to` on table `test` required. This step will fail if there are existing NULL values in that column.
  - Made the column `female_from` on table `test` required. This step will fail if there are existing NULL values in that column.
  - Made the column `female_to` on table `test` required. This step will fail if there are existing NULL values in that column.

*/
-- CreateEnum
CREATE TYPE "visit_status" AS ENUM ('registered', 'sample_collected', 'in_process', 'completed', 'delivered');

-- CreateEnum
CREATE TYPE "test_status" AS ENUM ('pending', 'assigned', 'in_progress', 'completed', 'verified');

-- CreateEnum
CREATE TYPE "report_status" AS ENUM ('draft', 'generated', 'reviewed', 'finalized', 'delivered');

-- DropIndex
DROP INDEX "report_token_id_key";

-- DropIndex
DROP INDEX "sale_closing_number_idx";

-- DropIndex
DROP INDEX "staff_contact_number_idx";

-- AlterTable
ALTER TABLE "patient" ALTER COLUMN "date_of_birth" SET DATA TYPE DATE;

-- AlterTable
ALTER TABLE "report" DROP COLUMN "status",
ADD COLUMN     "status" "report_status" NOT NULL DEFAULT 'draft';

-- AlterTable
ALTER TABLE "report_result" DROP COLUMN "status",
ADD COLUMN     "status" TEXT NOT NULL;

-- AlterTable
ALTER TABLE "sale" ALTER COLUMN "date" SET DATA TYPE DATE;

-- AlterTable
ALTER TABLE "staff" ALTER COLUMN "date_of_birth" SET DATA TYPE DATE;

-- AlterTable
ALTER TABLE "test" ALTER COLUMN "male_from" SET NOT NULL,
ALTER COLUMN "male_to" SET NOT NULL,
ALTER COLUMN "female_from" SET NOT NULL,
ALTER COLUMN "female_to" SET NOT NULL;

-- AlterTable
ALTER TABLE "token" DROP COLUMN "status",
ADD COLUMN     "status" "visit_status" NOT NULL DEFAULT 'registered';

-- AlterTable
ALTER TABLE "token_test" DROP COLUMN "status",
ADD COLUMN     "status" "test_status" NOT NULL DEFAULT 'pending';

-- DropEnum
DROP TYPE "ReportStatus";

-- DropEnum
DROP TYPE "TestStatus";

-- DropEnum
DROP TYPE "VisitStatus";

-- CreateIndex
CREATE INDEX "report_status_idx" ON "report"("status");

-- CreateIndex
CREATE INDEX "staff_email_idx" ON "staff"("email");

-- CreateIndex
CREATE INDEX "staff_emp_id_idx" ON "staff"("emp_id");

-- CreateIndex
CREATE INDEX "token_number_idx" ON "token"("token_number");

-- CreateIndex
CREATE INDEX "token_status_idx" ON "token"("status");

-- CreateIndex
CREATE INDEX "token_test_status_idx" ON "token_test"("status");

-- RenameIndex
ALTER INDEX "report_created_at_idx" RENAME TO "created_at_rpt_idx";

-- RenameIndex
ALTER INDEX "report_token_id_idx" RENAME TO "token_id_rpt_idx";

-- RenameIndex
ALTER INDEX "report_result_report_id_idx" RENAME TO "report_id_res_idx";

-- RenameIndex
ALTER INDEX "report_result_test_id_idx" RENAME TO "test_id_res_idx";

-- RenameIndex
ALTER INDEX "token_created_at_idx" RENAME TO "created_at_idx";

-- RenameIndex
ALTER INDEX "token_patient_id_idx" RENAME TO "patient_id_idx";

-- RenameIndex
ALTER INDEX "token_test_test_id_idx" RENAME TO "test_id_tt_idx";

-- RenameIndex
ALTER INDEX "token_test_token_id_idx" RENAME TO "token_id_tt_idx";
