import type { Metadata } from "next";
import { requireUser } from "@/lib/dal";
import { todayUtc } from "@/lib/format";
import { loadMemberProjectIds } from "@/server/queries/dashboard";
import { loadCalendarOwners, loadCalendarTasks } from "@/server/queries/calendar";
import { CalendarView } from "@/components/projects/calendar-view";

export const metadata: Metadata = { title: "Takvim — Follow" };

export default async function CalendarPage({
  searchParams,
}: {
  searchParams: Promise<{ year?: string; month?: string }>;
}) {
  const [user, params] = await Promise.all([requireUser(), searchParams]);
  const today = todayUtc();

  const year = parseIntInRange(params.year, today.getUTCFullYear(), 2000, 2100);
  const month = parseIntInRange(params.month, today.getUTCMonth(), 0, 11);

  const projectIds = await loadMemberProjectIds(user.id);
  const ownerMap = await loadCalendarOwners(projectIds);
  const tasks = await loadCalendarTasks(projectIds, year, month, ownerMap);

  return (
    <CalendarView
      tasks={tasks}
      owners={[...ownerMap.values()]}
      year={year}
      month={month}
      todayMs={today.getTime()}
    />
  );
}

function parseIntInRange(
  value: string | undefined,
  fallback: number,
  min: number,
  max: number,
): number {
  const parsed = Number.parseInt(value ?? "", 10);
  if (!Number.isFinite(parsed) || parsed < min || parsed > max) return fallback;
  return parsed;
}
