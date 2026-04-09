/*
  Warnings:
  - You are about to drop the column `refresh_token` on the `staff` table. All the data in the column will be lost.
  - Changed the type of `role` on the `staff` table from String to staff_role enum.

  Migration strategy:
  1. Create the staff_role enum type
  2. Drop the refresh_token column (no longer used)
  3. Add reset_code_expiry column for password reset with expiry
  4. Safely convert role String to staff_role enum using CAST
  5. Create the RefreshTokenSession table for per-device session management
*/

-- Step 1: Create the staff_role enum type
CREATE TYPE "staff_role" AS ENUM ('SuperAdmin', 'Admin', 'Receptionist', 'Phlebotomy');

-- Step 2: Drop the old refresh_token column (obsolete, replaced by RefreshTokenSession table)
ALTER TABLE "staff" DROP COLUMN "refresh_token";

-- Step 3: Add reset_code_expiry for password reset expiration
ALTER TABLE "staff" ADD COLUMN "reset_code_expiry" TIMESTAMP(3);

-- Step 4: Safely convert role to enum
-- First update any invalid role values to 'Admin' (safest default)
UPDATE "staff" SET "role" = 'Admin' WHERE "role" NOT IN ('SuperAdmin', 'Admin', 'Receptionist', 'Phlebotomy');

-- Then alter the column type with USING clause for safe casting
ALTER TABLE "staff" ALTER COLUMN "role" TYPE "staff_role" USING "role"::"staff_role";

-- Step 5: Create RefreshTokenSession table for per-device session management
CREATE TABLE "refresh_token_sessions" (
    "id" UUID NOT NULL,
    "staff_id" UUID NOT NULL,
    "token_hash" TEXT NOT NULL,
    "user_agent" TEXT,
    "ip_address" TEXT,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "revoked_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "refresh_token_sessions_pkey" PRIMARY KEY ("id")
);

-- Step 6: Create indexes for RefreshTokenSession
CREATE INDEX "refresh_token_sessions_staff_id_idx" ON "refresh_token_sessions"("staff_id");
CREATE INDEX "refresh_token_sessions_expires_at_idx" ON "refresh_token_sessions"("expires_at");
CREATE INDEX "refresh_token_sessions_revoked_at_idx" ON "refresh_token_sessions"("revoked_at");

-- Step 7: Add foreign key from RefreshTokenSession to Staff with CASCADE delete
ALTER TABLE "refresh_token_sessions" ADD CONSTRAINT "refresh_token_sessions_staff_id_fkey"
  FOREIGN KEY ("staff_id") REFERENCES "staff"("id") ON DELETE CASCADE ON UPDATE CASCADE;
