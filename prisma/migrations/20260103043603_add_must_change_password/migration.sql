-- CreateTable
CREATE TABLE "LoginAttempt" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "email" TEXT NOT NULL,
    "ipAddress" TEXT,
    "success" BOOLEAN NOT NULL,
    "reason" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "TwoFactorCode" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "type" TEXT NOT NULL DEFAULT 'email',
    "expiresAt" DATETIME NOT NULL,
    "usedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "TotpSecret" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "secret" TEXT NOT NULL,
    "verified" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "verifiedAt" DATETIME
);

-- CreateTable
CREATE TABLE "ClassTaskTeacher" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "classId" TEXT NOT NULL,
    "taskTeacherId" TEXT NOT NULL,
    "joinedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ClassTaskTeacher_classId_fkey" FOREIGN KEY ("classId") REFERENCES "Class" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "ClassTaskTeacher_taskTeacherId_fkey" FOREIGN KEY ("taskTeacherId") REFERENCES "TaskTeacher" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_User" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "email" TEXT NOT NULL,
    "password" TEXT,
    "name" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    "lastAiUsedAt" DATETIME,
    "status" TEXT NOT NULL DEFAULT 'pending_activation',
    "disabledAt" DATETIME,
    "disabledReason" TEXT,
    "activationToken" TEXT,
    "activationTokenExpiresAt" DATETIME,
    "activatedAt" DATETIME,
    "passwordResetToken" TEXT,
    "passwordResetTokenExpiresAt" DATETIME,
    "mustChangePassword" BOOLEAN NOT NULL DEFAULT false,
    "studentId" TEXT,
    "parentId" TEXT,
    "inClassTeacherId" TEXT,
    "taskTeacherId" TEXT,
    "adminId" TEXT,
    "studentClassId" TEXT,
    CONSTRAINT "User_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "Student" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "User_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "Parent" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "User_inClassTeacherId_fkey" FOREIGN KEY ("inClassTeacherId") REFERENCES "InClassTeacher" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "User_taskTeacherId_fkey" FOREIGN KEY ("taskTeacherId") REFERENCES "TaskTeacher" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "User_adminId_fkey" FOREIGN KEY ("adminId") REFERENCES "Admin" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "User_studentClassId_fkey" FOREIGN KEY ("studentClassId") REFERENCES "Class" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_User" ("activatedAt", "activationToken", "activationTokenExpiresAt", "adminId", "createdAt", "disabledAt", "disabledReason", "email", "id", "inClassTeacherId", "lastAiUsedAt", "name", "parentId", "password", "passwordResetToken", "passwordResetTokenExpiresAt", "status", "studentClassId", "studentId", "taskTeacherId", "updatedAt") SELECT "activatedAt", "activationToken", "activationTokenExpiresAt", "adminId", "createdAt", "disabledAt", "disabledReason", "email", "id", "inClassTeacherId", "lastAiUsedAt", "name", "parentId", "password", "passwordResetToken", "passwordResetTokenExpiresAt", "status", "studentClassId", "studentId", "taskTeacherId", "updatedAt" FROM "User";
DROP TABLE "User";
ALTER TABLE "new_User" RENAME TO "User";
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");
CREATE UNIQUE INDEX "User_activationToken_key" ON "User"("activationToken");
CREATE UNIQUE INDEX "User_passwordResetToken_key" ON "User"("passwordResetToken");
CREATE UNIQUE INDEX "User_studentId_key" ON "User"("studentId");
CREATE UNIQUE INDEX "User_parentId_key" ON "User"("parentId");
CREATE UNIQUE INDEX "User_inClassTeacherId_key" ON "User"("inClassTeacherId");
CREATE UNIQUE INDEX "User_taskTeacherId_key" ON "User"("taskTeacherId");
CREATE UNIQUE INDEX "User_adminId_key" ON "User"("adminId");
CREATE INDEX "User_studentClassId_idx" ON "User"("studentClassId");
CREATE INDEX "User_status_idx" ON "User"("status");
CREATE INDEX "User_activationToken_idx" ON "User"("activationToken");
CREATE INDEX "User_passwordResetToken_idx" ON "User"("passwordResetToken");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE INDEX "LoginAttempt_email_idx" ON "LoginAttempt"("email");

-- CreateIndex
CREATE INDEX "LoginAttempt_createdAt_idx" ON "LoginAttempt"("createdAt");

-- CreateIndex
CREATE INDEX "LoginAttempt_email_createdAt_idx" ON "LoginAttempt"("email", "createdAt");

-- CreateIndex
CREATE INDEX "TwoFactorCode_userId_idx" ON "TwoFactorCode"("userId");

-- CreateIndex
CREATE INDEX "TwoFactorCode_code_idx" ON "TwoFactorCode"("code");

-- CreateIndex
CREATE INDEX "TwoFactorCode_expiresAt_idx" ON "TwoFactorCode"("expiresAt");

-- CreateIndex
CREATE UNIQUE INDEX "TotpSecret_userId_key" ON "TotpSecret"("userId");

-- CreateIndex
CREATE INDEX "TotpSecret_userId_idx" ON "TotpSecret"("userId");

-- CreateIndex
CREATE INDEX "ClassTaskTeacher_classId_idx" ON "ClassTaskTeacher"("classId");

-- CreateIndex
CREATE INDEX "ClassTaskTeacher_taskTeacherId_idx" ON "ClassTaskTeacher"("taskTeacherId");

-- CreateIndex
CREATE UNIQUE INDEX "ClassTaskTeacher_classId_taskTeacherId_key" ON "ClassTaskTeacher"("classId", "taskTeacherId");
