-- CreateTable
CREATE TABLE "Rubric" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "taskId" TEXT NOT NULL,
    "dimensions" TEXT NOT NULL,
    "totalPoints" INTEGER NOT NULL,
    "subject" TEXT,
    "gradeLevel" TEXT,
    "aiGenerated" BOOLEAN NOT NULL DEFAULT false,
    "aiPrompt" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Rubric_taskId_fkey" FOREIGN KEY ("taskId") REFERENCES "Task" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "AIGrading" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "submissionId" TEXT NOT NULL,
    "totalScore" REAL NOT NULL,
    "breakdown" TEXT NOT NULL,
    "overallFeedback" TEXT,
    "strengths" TEXT,
    "improvements" TEXT,
    "rawResponse" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'completed',
    "errorMessage" TEXT,
    "adopted" BOOLEAN NOT NULL DEFAULT false,
    "adoptedAt" DATETIME,
    "modelUsed" TEXT NOT NULL,
    "tokensUsed" INTEGER,
    "processingTime" INTEGER,
    "analyzedFiles" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AIGrading_submissionId_fkey" FOREIGN KEY ("submissionId") REFERENCES "Submission" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "Rubric_taskId_key" ON "Rubric"("taskId");

-- CreateIndex
CREATE INDEX "Rubric_taskId_idx" ON "Rubric"("taskId");

-- CreateIndex
CREATE INDEX "AIGrading_submissionId_idx" ON "AIGrading"("submissionId");

-- CreateIndex
CREATE INDEX "AIGrading_status_idx" ON "AIGrading"("status");

-- CreateIndex
CREATE INDEX "AIGrading_adopted_idx" ON "AIGrading"("adopted");

-- CreateIndex
CREATE INDEX "AIGrading_createdAt_idx" ON "AIGrading"("createdAt");
