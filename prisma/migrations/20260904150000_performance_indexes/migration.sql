-- Liste gorunumunun siralamalari icin bilesik index'ler.
-- taskOrderBy() uc sekilde siralar ve hepsi tek proje icindedir; projectId olmadan
-- 10k gorevde planlayici tum tabloyu tarayip siralamak zorunda kaliyordu.
CREATE INDEX "tasks_projectId_updatedAt_idx" ON "tasks"("projectId", "updatedAt");
CREATE INDEX "tasks_projectId_dueDate_idx" ON "tasks"("projectId", "dueDate");
CREATE INDEX "tasks_projectId_priority_idx" ON "tasks"("projectId", "priority");

-- Yorum ekleri commentId ile cekiliyordu ama index yoktu (taskId ve messageId vardi).
CREATE INDEX "attachments_commentId_idx" ON "attachments"("commentId");
