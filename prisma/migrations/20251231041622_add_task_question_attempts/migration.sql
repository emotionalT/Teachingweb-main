-- AlterTable
ALTER TABLE "Submission" ADD COLUMN "practiceStartTime" DATETIME;
ALTER TABLE "Submission" ADD COLUMN "practiceTotalTime" INTEGER;

-- CreateTable
CREATE TABLE "TaskQuestionAttempt" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "submissionId" TEXT NOT NULL,
    "questionId" TEXT NOT NULL,
    "attemptNumber" INTEGER NOT NULL,
    "answer" TEXT NOT NULL,
    "isCorrect" BOOLEAN NOT NULL,
    "timeSpent" INTEGER NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "TaskQuestionAttempt_submissionId_fkey" FOREIGN KEY ("submissionId") REFERENCES "Submission" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "TaskQuestionAttempt_questionId_fkey" FOREIGN KEY ("questionId") REFERENCES "Question" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "TaskQuestionAttempt_submissionId_idx" ON "TaskQuestionAttempt"("submissionId");

-- CreateIndex
CREATE INDEX "TaskQuestionAttempt_questionId_idx" ON "TaskQuestionAttempt"("questionId");

-- CreateIndex
CREATE INDEX "TaskQuestionAttempt_attemptNumber_idx" ON "TaskQuestionAttempt"("attemptNumber");
