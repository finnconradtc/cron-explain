/** Compute the next run times for a parsed cron schedule (local time). */
import type { CronSchedule } from "./parser.js";

function matches(schedule: CronSchedule, date: Date): boolean {
  const minuteOk = schedule.minute.values.includes(date.getMinutes());
  const hourOk = schedule.hour.values.includes(date.getHours());
  const monthOk = schedule.month.values.includes(date.getMonth() + 1);

  if (!minuteOk || !hourOk || !monthOk) return false;

  const domField = schedule.dayOfMonth;
  const dowField = schedule.dayOfWeek;
  const domOk = domField.values.includes(date.getDate());
  const dowOk = dowField.values.includes(date.getDay());

  // Standard cron rule: if both day fields are restricted, match on EITHER.
  // If only one is restricted, that one must match.
  if (!domField.wildcard && !dowField.wildcard) {
    return domOk || dowOk;
  }
  if (!domField.wildcard) return domOk;
  if (!dowField.wildcard) return dowOk;
  return true;
}

/**
 * Return the next `count` times the schedule fires strictly after `from`.
 * Iterates minute-by-minute with a safety bound of ~4 years.
 */
export function nextRuns(
  schedule: CronSchedule,
  from: Date = new Date(),
  count = 5,
): Date[] {
  const results: Date[] = [];

  // Start at the next whole minute, dropping seconds/millis.
  const cursor = new Date(from.getTime());
  cursor.setSeconds(0, 0);
  cursor.setMinutes(cursor.getMinutes() + 1);

  const maxIterations = 60 * 24 * 366 * 4; // ~4 years of minutes
  let i = 0;

  while (results.length < count && i < maxIterations) {
    if (matches(schedule, cursor)) {
      results.push(new Date(cursor.getTime()));
    }
    cursor.setMinutes(cursor.getMinutes() + 1);
    i++;
  }

  return results;
}
