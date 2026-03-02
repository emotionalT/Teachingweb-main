-- CreateTable
CREATE TABLE "InteractiveWidget" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "blockId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "config" TEXT NOT NULL,
    "marker" TEXT NOT NULL,
    "title" TEXT,
    "description" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "InteractiveWidget_blockId_fkey" FOREIGN KEY ("blockId") REFERENCES "ContentBlock" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "InteractiveWidget_blockId_idx" ON "InteractiveWidget"("blockId");

-- CreateIndex
CREATE INDEX "InteractiveWidget_type_idx" ON "InteractiveWidget"("type");

-- CreateIndex
CREATE INDEX "InteractiveWidget_marker_idx" ON "InteractiveWidget"("marker");
