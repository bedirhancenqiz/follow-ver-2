-- AlterEnum
ALTER TYPE "NotificationType" ADD VALUE 'TASK_OVERDUE';

-- AlterTable
ALTER TABLE "tasks" ADD COLUMN     "dueSoonNotifiedFor" TIMESTAMP(3),
ADD COLUMN     "overdueNotifiedFor" TIMESTAMP(3);
