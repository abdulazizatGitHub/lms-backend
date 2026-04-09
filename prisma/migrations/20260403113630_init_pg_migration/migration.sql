-- CreateEnum
CREATE TYPE "VisitStatus" AS ENUM ('REGISTERED', 'SAMPLE_COLLECTED', 'IN_PROCESS', 'COMPLETED', 'DELIVERED');

-- CreateEnum
CREATE TYPE "TestStatus" AS ENUM ('PENDING', 'ASSIGNED', 'IN_PROGRESS', 'COMPLETED', 'VERIFIED');

-- CreateEnum
CREATE TYPE "ReportStatus" AS ENUM ('DRAFT', 'GENERATED', 'REVIEWED', 'FINALIZED', 'DELIVERED');

-- CreateTable
CREATE TABLE "staff" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "father_name" TEXT NOT NULL,
    "gender" TEXT NOT NULL,
    "date_of_birth" TIMESTAMP(3) NOT NULL,
    "role" TEXT NOT NULL,
    "shift" TEXT NOT NULL,
    "contact_number" TEXT NOT NULL,
    "cnic" TEXT NOT NULL,
    "address" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "image_public_id" TEXT NOT NULL,
    "image_url" TEXT NOT NULL,
    "emp_id" TEXT NOT NULL,
    "password" TEXT NOT NULL,
    "force_password_change" BOOLEAN NOT NULL DEFAULT true,
    "reset_code" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "staff_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "patient" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "gender" TEXT NOT NULL,
    "date_of_birth" TIMESTAMP(3) NOT NULL,
    "cnic" TEXT NOT NULL,
    "mobile_number" TEXT NOT NULL,
    "address" TEXT NOT NULL,
    "email" TEXT,
    "ref_doctor" TEXT,
    "internal_remarks" TEXT,
    "patient_remarks" TEXT,
    "pin" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "patient_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "test" (
    "id" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "price" DECIMAL(10,2) NOT NULL,
    "section" TEXT NOT NULL,
    "sample_type" TEXT NOT NULL,
    "sample_quantity" TEXT NOT NULL,
    "unit" TEXT NOT NULL,
    "male_from" DECIMAL(10,2),
    "male_to" DECIMAL(10,2),
    "female_from" DECIMAL(10,2),
    "female_to" DECIMAL(10,2),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "test_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "token" (
    "id" UUID NOT NULL,
    "token_number" TEXT NOT NULL,
    "patient_id" UUID NOT NULL,
    "grand_total" DECIMAL(10,2) NOT NULL,
    "generated_by" TEXT NOT NULL,
    "status" "VisitStatus" NOT NULL DEFAULT 'REGISTERED',
    "remark" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "token_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "token_test" (
    "id" UUID NOT NULL,
    "token_id" UUID NOT NULL,
    "test_id" UUID NOT NULL,
    "price_at_sale" DECIMAL(10,2) NOT NULL,
    "status" "TestStatus" NOT NULL DEFAULT 'PENDING',

    CONSTRAINT "token_test_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "report" (
    "id" UUID NOT NULL,
    "token_id" UUID NOT NULL,
    "remarks" TEXT,
    "generated_by" TEXT,
    "status" "ReportStatus" NOT NULL DEFAULT 'DRAFT',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "report_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "report_result" (
    "id" UUID NOT NULL,
    "report_id" UUID NOT NULL,
    "test_id" UUID NOT NULL,
    "result" DECIMAL(10,2) NOT NULL,
    "status" "TestStatus" NOT NULL DEFAULT 'COMPLETED',

    CONSTRAINT "report_result_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sale" (
    "id" UUID NOT NULL,
    "user" TEXT NOT NULL,
    "date" TIMESTAMP(3) NOT NULL,
    "closing_number" TEXT NOT NULL,
    "total_tokens" INTEGER NOT NULL,
    "total_amount" DECIMAL(10,2) NOT NULL,
    "remarks" TEXT,

    CONSTRAINT "sale_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "staff_contact_number_key" ON "staff"("contact_number");

-- CreateIndex
CREATE UNIQUE INDEX "staff_cnic_key" ON "staff"("cnic");

-- CreateIndex
CREATE UNIQUE INDEX "staff_email_key" ON "staff"("email");

-- CreateIndex
CREATE UNIQUE INDEX "staff_emp_id_key" ON "staff"("emp_id");

-- CreateIndex
CREATE INDEX "staff_cnic_idx" ON "staff"("cnic");

-- CreateIndex
CREATE INDEX "staff_contact_number_idx" ON "staff"("contact_number");

-- CreateIndex
CREATE UNIQUE INDEX "patient_cnic_key" ON "patient"("cnic");

-- CreateIndex
CREATE UNIQUE INDEX "patient_mobile_number_key" ON "patient"("mobile_number");

-- CreateIndex
CREATE UNIQUE INDEX "patient_pin_key" ON "patient"("pin");

-- CreateIndex
CREATE INDEX "patient_cnic_idx" ON "patient"("cnic");

-- CreateIndex
CREATE INDEX "patient_mobile_number_idx" ON "patient"("mobile_number");

-- CreateIndex
CREATE INDEX "patient_pin_idx" ON "patient"("pin");

-- CreateIndex
CREATE UNIQUE INDEX "test_code_key" ON "test"("code");

-- CreateIndex
CREATE INDEX "test_code_idx" ON "test"("code");

-- CreateIndex
CREATE UNIQUE INDEX "token_token_number_key" ON "token"("token_number");

-- CreateIndex
CREATE INDEX "token_patient_id_idx" ON "token"("patient_id");

-- CreateIndex
CREATE INDEX "token_status_idx" ON "token"("status");

-- CreateIndex
CREATE INDEX "token_created_at_idx" ON "token"("created_at");

-- CreateIndex
CREATE INDEX "token_test_token_id_idx" ON "token_test"("token_id");

-- CreateIndex
CREATE INDEX "token_test_test_id_idx" ON "token_test"("test_id");

-- CreateIndex
CREATE UNIQUE INDEX "report_token_id_key" ON "report"("token_id");

-- CreateIndex
CREATE INDEX "report_token_id_idx" ON "report"("token_id");

-- CreateIndex
CREATE INDEX "report_status_idx" ON "report"("status");

-- CreateIndex
CREATE INDEX "report_created_at_idx" ON "report"("created_at");

-- CreateIndex
CREATE INDEX "report_result_report_id_idx" ON "report_result"("report_id");

-- CreateIndex
CREATE INDEX "report_result_test_id_idx" ON "report_result"("test_id");

-- CreateIndex
CREATE INDEX "sale_date_idx" ON "sale"("date");

-- CreateIndex
CREATE INDEX "sale_closing_number_idx" ON "sale"("closing_number");

-- AddForeignKey
ALTER TABLE "token" ADD CONSTRAINT "token_patient_id_fkey" FOREIGN KEY ("patient_id") REFERENCES "patient"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "token_test" ADD CONSTRAINT "token_test_token_id_fkey" FOREIGN KEY ("token_id") REFERENCES "token"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "token_test" ADD CONSTRAINT "token_test_test_id_fkey" FOREIGN KEY ("test_id") REFERENCES "test"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "report" ADD CONSTRAINT "report_token_id_fkey" FOREIGN KEY ("token_id") REFERENCES "token"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "report_result" ADD CONSTRAINT "report_result_report_id_fkey" FOREIGN KEY ("report_id") REFERENCES "report"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "report_result" ADD CONSTRAINT "report_result_test_id_fkey" FOREIGN KEY ("test_id") REFERENCES "test"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
