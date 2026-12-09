-- CreateEnum
CREATE TYPE "Role" AS ENUM ('LEADER', 'MEMBER', 'PARENT', 'ANSAR', 'PARTNER');

-- CreateEnum
CREATE TYPE "AgeBand" AS ENUM ('UNDER_13', 'TEEN_13_17', 'ADULT_18_PLUS');

-- CreateEnum
CREATE TYPE "Prayer" AS ENUM ('FAJR', 'DHUHR', 'ASR', 'MAGHRIB', 'ISHA', 'TARAWEEH');

-- CreateEnum
CREATE TYPE "CalcMethod" AS ENUM ('ISNA', 'MWL', 'MOONSIGHTING', 'UMM_AL_QURA', 'KARACHI');

-- CreateEnum
CREATE TYPE "AsrSchool" AS ENUM ('STANDARD', 'HANAFI');

-- CreateEnum
CREATE TYPE "CheckInMethod" AS ENUM ('QR', 'ROLLCALL', 'SCHOOL');

-- CreateEnum
CREATE TYPE "TravelMode" AS ENUM ('WALK', 'DRIVE');

-- CreateEnum
CREATE TYPE "BonusCategory" AS ENUM ('QURAN', 'MEMORISED', 'HELPED', 'BROUGHT_FRIEND', 'HALAQAH', 'SPECIAL');

-- CreateEnum
CREATE TYPE "ForfeitStatus" AS ENUM ('PICKED', 'DONE_BY_MEMBER', 'CONFIRMED');

-- CreateEnum
CREATE TYPE "ConsentStatus" AS ENUM ('NOT_REQUIRED', 'SELF_ATTESTED', 'GUARDIAN_CONFIRMED');

-- CreateEnum
CREATE TYPE "GiverType" AS ENUM ('ANSAR', 'PARTNER', 'FAMILY');

-- CreateEnum
CREATE TYPE "PledgeKind" AS ENUM ('EIDI', 'MEAL', 'ITEM');

-- CreateEnum
CREATE TYPE "MealType" AS ENUM ('IFTAR', 'AFTER_TARAWEEH', 'SUHOOR', 'EID_BREAKFAST');

-- CreateEnum
CREATE TYPE "PledgeTrigger" AS ENUM ('MILESTONE', 'SQUAD_NIGHT', 'EID');

-- CreateEnum
CREATE TYPE "PledgeStatus" AS ENUM ('PENDING_APPROVAL', 'APPROVED', 'REJECTED', 'GIVEN');

-- CreateEnum
CREATE TYPE "RideStatus" AS ENUM ('REQUESTED', 'OFFERED', 'APPROVED', 'PICKED_UP', 'AT_MASJID', 'DROPPED_HOME', 'DECLINED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "SchoolRequestStatus" AS ENUM ('PENDING', 'CONFIRMED', 'REJECTED');

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "email" TEXT,
    "username" TEXT,
    "passwordHash" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "roles" "Role"[],
    "ageBand" "AgeBand" NOT NULL,
    "guardianId" TEXT,
    "avatarSeed" TEXT NOT NULL,
    "isDemo" BOOLEAN NOT NULL DEFAULT false,
    "masjidApproved" BOOLEAN NOT NULL DEFAULT false,
    "businessName" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Squad" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "masjidName" TEXT NOT NULL,
    "city" TEXT NOT NULL,
    "country" TEXT NOT NULL,
    "latitude" DOUBLE PRECISION NOT NULL,
    "longitude" DOUBLE PRECISION NOT NULL,
    "timezone" TEXT NOT NULL,
    "meetPoint" TEXT NOT NULL,
    "method" "CalcMethod" NOT NULL,
    "asrSchool" "AsrSchool" NOT NULL,
    "iqamahOffsets" JSONB NOT NULL,
    "weekdayPrayers" "Prayer"[],
    "weekendPrayers" "Prayer"[],
    "weekendDays" INTEGER[] DEFAULT ARRAY[0, 6]::INTEGER[],
    "inviteCode" TEXT NOT NULL,
    "isDemo" BOOLEAN NOT NULL DEFAULT false,
    "leaderId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Squad_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SquadMember" (
    "id" TEXT NOT NULL,
    "squadId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "isLeader" BOOLEAN NOT NULL DEFAULT false,
    "isMsaLead" BOOLEAN NOT NULL DEFAULT false,
    "consentStatus" "ConsentStatus" NOT NULL DEFAULT 'NOT_REQUIRED',
    "guardianEmail" TEXT,
    "joinedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SquadMember_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Challenge" (
    "id" TEXT NOT NULL,
    "squadId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "startDate" TEXT NOT NULL,
    "days" INTEGER NOT NULL DEFAULT 30,
    "taraweeh" BOOLEAN NOT NULL DEFAULT false,
    "eidDate" TEXT,

    CONSTRAINT "Challenge_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PrayerDay" (
    "id" TEXT NOT NULL,
    "squadId" TEXT NOT NULL,
    "date" TEXT NOT NULL,
    "timings" JSONB NOT NULL,
    "hijri" JSONB NOT NULL,
    "fetchedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PrayerDay_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PrayerSlot" (
    "id" TEXT NOT NULL,
    "squadId" TEXT NOT NULL,
    "date" TEXT NOT NULL,
    "prayer" "Prayer" NOT NULL,
    "adhanAt" TIMESTAMP(3) NOT NULL,
    "iqamahAt" TIMESTAMP(3) NOT NULL,
    "demoOpenUntil" TIMESTAMP(3),

    CONSTRAINT "PrayerSlot_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "GoingPing" (
    "id" TEXT NOT NULL,
    "slotId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "mode" "TravelMode" NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "GoingPing_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CheckIn" (
    "id" TEXT NOT NULL,
    "slotId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "method" "CheckInMethod" NOT NULL,
    "points" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "removedAt" TIMESTAMP(3),

    CONSTRAINT "CheckIn_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SchoolCheckInRequest" (
    "id" TEXT NOT NULL,
    "squadId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "date" TEXT NOT NULL,
    "prayer" "Prayer" NOT NULL,
    "status" "SchoolRequestStatus" NOT NULL DEFAULT 'PENDING',
    "confirmedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SchoolCheckInRequest_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Excuse" (
    "id" TEXT NOT NULL,
    "squadId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "date" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "setById" TEXT NOT NULL,

    CONSTRAINT "Excuse_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BonusAward" (
    "id" TEXT NOT NULL,
    "squadId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "date" TEXT NOT NULL,
    "category" "BonusCategory" NOT NULL,
    "points" INTEGER NOT NULL,
    "note" TEXT,
    "byLeaderId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BonusAward_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Forfeit" (
    "id" TEXT NOT NULL,
    "squadId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "slotId" TEXT NOT NULL,
    "task" TEXT NOT NULL,
    "status" "ForfeitStatus" NOT NULL DEFAULT 'PICKED',
    "confirmedAt" TIMESTAMP(3),

    CONSTRAINT "Forfeit_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Pledge" (
    "id" TEXT NOT NULL,
    "squadId" TEXT NOT NULL,
    "giverId" TEXT NOT NULL,
    "giverType" "GiverType" NOT NULL,
    "kind" "PledgeKind" NOT NULL,
    "mealType" "MealType",
    "description" TEXT NOT NULL,
    "trigger" "PledgeTrigger" NOT NULL,
    "milestoneDays" INTEGER,
    "targetDate" TEXT,
    "targetCount" INTEGER,
    "recipientUserId" TEXT,
    "anonymous" BOOLEAN NOT NULL DEFAULT false,
    "status" "PledgeStatus" NOT NULL DEFAULT 'PENDING_APPROVAL',
    "approvedById" TEXT,
    "givenAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Pledge_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PledgeFulfilment" (
    "id" TEXT NOT NULL,
    "pledgeId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "earnedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "handedOverAt" TIMESTAMP(3),

    CONSTRAINT "PledgeFulfilment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ParentScan" (
    "id" TEXT NOT NULL,
    "scannerId" TEXT NOT NULL,
    "scannedId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ParentScan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ParentLink" (
    "id" TEXT NOT NULL,
    "parentAId" TEXT NOT NULL,
    "parentBId" TEXT NOT NULL,
    "verifiedAt" TIMESTAMP(3),
    "blockedById" TEXT,

    CONSTRAINT "ParentLink_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Ride" (
    "id" TEXT NOT NULL,
    "squadId" TEXT NOT NULL,
    "slotId" TEXT NOT NULL,
    "childId" TEXT NOT NULL,
    "requesterId" TEXT NOT NULL,
    "driverId" TEXT,
    "status" "RideStatus" NOT NULL DEFAULT 'REQUESTED',
    "approvedAt" TIMESTAMP(3),
    "timeline" JSONB NOT NULL DEFAULT '{}',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Ride_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE UNIQUE INDEX "User_username_key" ON "User"("username");

-- CreateIndex
CREATE UNIQUE INDEX "Squad_inviteCode_key" ON "Squad"("inviteCode");

-- CreateIndex
CREATE INDEX "SquadMember_userId_idx" ON "SquadMember"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "SquadMember_squadId_userId_key" ON "SquadMember"("squadId", "userId");

-- CreateIndex
CREATE INDEX "Challenge_squadId_idx" ON "Challenge"("squadId");

-- CreateIndex
CREATE UNIQUE INDEX "PrayerDay_squadId_date_key" ON "PrayerDay"("squadId", "date");

-- CreateIndex
CREATE UNIQUE INDEX "PrayerSlot_squadId_date_prayer_key" ON "PrayerSlot"("squadId", "date", "prayer");

-- CreateIndex
CREATE UNIQUE INDEX "GoingPing_slotId_userId_key" ON "GoingPing"("slotId", "userId");

-- CreateIndex
CREATE INDEX "CheckIn_userId_idx" ON "CheckIn"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "CheckIn_slotId_userId_key" ON "CheckIn"("slotId", "userId");

-- CreateIndex
CREATE INDEX "SchoolCheckInRequest_squadId_status_idx" ON "SchoolCheckInRequest"("squadId", "status");

-- CreateIndex
CREATE INDEX "Excuse_squadId_userId_idx" ON "Excuse"("squadId", "userId");

-- CreateIndex
CREATE INDEX "BonusAward_squadId_userId_date_idx" ON "BonusAward"("squadId", "userId", "date");

-- CreateIndex
CREATE UNIQUE INDEX "Forfeit_userId_slotId_key" ON "Forfeit"("userId", "slotId");

-- CreateIndex
CREATE INDEX "Pledge_squadId_status_idx" ON "Pledge"("squadId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "PledgeFulfilment_pledgeId_userId_key" ON "PledgeFulfilment"("pledgeId", "userId");

-- CreateIndex
CREATE INDEX "ParentScan_scannerId_scannedId_idx" ON "ParentScan"("scannerId", "scannedId");

-- CreateIndex
CREATE UNIQUE INDEX "ParentLink_parentAId_parentBId_key" ON "ParentLink"("parentAId", "parentBId");

-- CreateIndex
CREATE INDEX "Ride_squadId_status_idx" ON "Ride"("squadId", "status");

-- AddForeignKey
ALTER TABLE "User" ADD CONSTRAINT "User_guardianId_fkey" FOREIGN KEY ("guardianId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Squad" ADD CONSTRAINT "Squad_leaderId_fkey" FOREIGN KEY ("leaderId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SquadMember" ADD CONSTRAINT "SquadMember_squadId_fkey" FOREIGN KEY ("squadId") REFERENCES "Squad"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SquadMember" ADD CONSTRAINT "SquadMember_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Challenge" ADD CONSTRAINT "Challenge_squadId_fkey" FOREIGN KEY ("squadId") REFERENCES "Squad"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PrayerDay" ADD CONSTRAINT "PrayerDay_squadId_fkey" FOREIGN KEY ("squadId") REFERENCES "Squad"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PrayerSlot" ADD CONSTRAINT "PrayerSlot_squadId_fkey" FOREIGN KEY ("squadId") REFERENCES "Squad"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GoingPing" ADD CONSTRAINT "GoingPing_slotId_fkey" FOREIGN KEY ("slotId") REFERENCES "PrayerSlot"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GoingPing" ADD CONSTRAINT "GoingPing_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CheckIn" ADD CONSTRAINT "CheckIn_slotId_fkey" FOREIGN KEY ("slotId") REFERENCES "PrayerSlot"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CheckIn" ADD CONSTRAINT "CheckIn_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SchoolCheckInRequest" ADD CONSTRAINT "SchoolCheckInRequest_squadId_fkey" FOREIGN KEY ("squadId") REFERENCES "Squad"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SchoolCheckInRequest" ADD CONSTRAINT "SchoolCheckInRequest_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SchoolCheckInRequest" ADD CONSTRAINT "SchoolCheckInRequest_confirmedById_fkey" FOREIGN KEY ("confirmedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Excuse" ADD CONSTRAINT "Excuse_squadId_fkey" FOREIGN KEY ("squadId") REFERENCES "Squad"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Excuse" ADD CONSTRAINT "Excuse_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Excuse" ADD CONSTRAINT "Excuse_setById_fkey" FOREIGN KEY ("setById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BonusAward" ADD CONSTRAINT "BonusAward_squadId_fkey" FOREIGN KEY ("squadId") REFERENCES "Squad"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BonusAward" ADD CONSTRAINT "BonusAward_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BonusAward" ADD CONSTRAINT "BonusAward_byLeaderId_fkey" FOREIGN KEY ("byLeaderId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Forfeit" ADD CONSTRAINT "Forfeit_squadId_fkey" FOREIGN KEY ("squadId") REFERENCES "Squad"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Forfeit" ADD CONSTRAINT "Forfeit_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Forfeit" ADD CONSTRAINT "Forfeit_slotId_fkey" FOREIGN KEY ("slotId") REFERENCES "PrayerSlot"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Pledge" ADD CONSTRAINT "Pledge_squadId_fkey" FOREIGN KEY ("squadId") REFERENCES "Squad"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Pledge" ADD CONSTRAINT "Pledge_giverId_fkey" FOREIGN KEY ("giverId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Pledge" ADD CONSTRAINT "Pledge_recipientUserId_fkey" FOREIGN KEY ("recipientUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Pledge" ADD CONSTRAINT "Pledge_approvedById_fkey" FOREIGN KEY ("approvedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PledgeFulfilment" ADD CONSTRAINT "PledgeFulfilment_pledgeId_fkey" FOREIGN KEY ("pledgeId") REFERENCES "Pledge"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PledgeFulfilment" ADD CONSTRAINT "PledgeFulfilment_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ParentScan" ADD CONSTRAINT "ParentScan_scannerId_fkey" FOREIGN KEY ("scannerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ParentScan" ADD CONSTRAINT "ParentScan_scannedId_fkey" FOREIGN KEY ("scannedId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ParentLink" ADD CONSTRAINT "ParentLink_parentAId_fkey" FOREIGN KEY ("parentAId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ParentLink" ADD CONSTRAINT "ParentLink_parentBId_fkey" FOREIGN KEY ("parentBId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ParentLink" ADD CONSTRAINT "ParentLink_blockedById_fkey" FOREIGN KEY ("blockedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Ride" ADD CONSTRAINT "Ride_squadId_fkey" FOREIGN KEY ("squadId") REFERENCES "Squad"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Ride" ADD CONSTRAINT "Ride_slotId_fkey" FOREIGN KEY ("slotId") REFERENCES "PrayerSlot"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Ride" ADD CONSTRAINT "Ride_childId_fkey" FOREIGN KEY ("childId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Ride" ADD CONSTRAINT "Ride_requesterId_fkey" FOREIGN KEY ("requesterId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Ride" ADD CONSTRAINT "Ride_driverId_fkey" FOREIGN KEY ("driverId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
