-- AlterTable
ALTER TABLE "trade" ADD COLUMN     "reviewedAt" TIMESTAMP(3);

-- CreateIndex
CREATE INDEX "trade_userId_reviewedAt_idx" ON "trade"("userId", "reviewedAt");
