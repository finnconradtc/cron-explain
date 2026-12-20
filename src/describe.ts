/** Turn a parsed cron schedule into a plain-English sentence. */
import type { CronField, CronSchedule } from "./parser.js";

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

const DAYS = [
  "Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday",
];

function pad(n: number): string {
  return n.toString().padStart(2, "0");
}

/** Detect an evenly-spaced sequence covering the whole field, e.g. every 15 min. */
function detectStep(field: CronField, min: number, max: number): number | null {
  if (field.values.length < 2) return null;
  const step = field.values[1] - field.values[0];
  if (step < 2) return null;
  if (field.values[0] !== min) return null;
  for (let i = 1; i < field.values.length; i++) {
    if (field.values[i] - field.values[i - 1] !== step) return null;
  }
  // Must reach near the top so it truly reads as "every N".
  if (field.values[field.values.length - 1] + step <= max) return null;
  return step;
}

function joinList(items: string[]): string {
  if (items.length === 1) return items[0];
  if (items.length === 2) return `${items[0]} and ${items[1]}`;
  return `${items.slice(0, -1).join(", ")}, and ${items[items.length - 1]}`;
}

/** Render the set of hours as "between HH:00 and HH:00" or a short list. */
function describeHourWindow(field: CronField): string {
  const vals = field.values;
  const contiguous =
    vals.length > 1 && vals[vals.length - 1] - vals[0] === vals.length - 1;
  if (contiguous) {
    return `between ${pad(vals[0])}:00 and ${pad(vals[vals.length - 1])}:00`;
  }
  return `during ${joinList(vals.map((h) => `${pad(h)}:00`))}`;
}

function describeTime(schedule: CronSchedule): string {
  const { minute, hour } = schedule;

  // Every minute.
  if (minute.wildcard && hour.wildcard) {
    return "every minute";
  }

  // Every N minutes.
  const minStep = detectStep(minute, 0, 59);
  if (minStep && hour.wildcard) {
    return `every ${minStep} minutes`;
  }

  // Every N minutes within a window of hours.
  if (minStep && !hour.wildcard) {
    return `every ${minStep} minutes ${describeHourWindow(hour)}`;
  }

  // Every minute of specific hours.
  if (minute.wildcard && !hour.wildcard) {
    return `every minute ${describeHourWindow(hour)}`;
  }

  // Every N hours (at a fixed minute).
  const hourStep = detectStep(hour, 0, 23);
  if (minute.values.length === 1 && hourStep) {
    return `every ${hourStep} hours at minute ${minute.values[0]}`;
  }

  // Specific times of day (cartesian product of hours x minutes).
  const times: string[] = [];
  for (const h of hour.values) {
    for (const m of minute.values) {
      times.push(`${pad(h)}:${pad(m)}`);
    }
  }
  if (times.length <= 6) {
    return `at ${joinList(times)}`;
  }
  return `at ${times.length} times a day`;
}

function describeDayOfWeek(field: CronField): string | null {
  if (field.wildcard) return null;
  const names = field.values.map((d) => DAYS[d]);
  return `on ${joinList(names)}`;
}

function describeDayOfMonth(field: CronField): string | null {
  if (field.wildcard) return null;
  const step = detectStep(field, 1, 31);
  if (step) return `every ${step} days of the month`;
  const ordinals = field.values.map(ordinal);
  return `on the ${joinList(ordinals)}`;
}

function describeMonth(field: CronField): string | null {
  if (field.wildcard) return null;
  const names = field.values.map((m) => MONTHS[m - 1]);
  return `in ${joinList(names)}`;
}

function ordinal(n: number): string {
  const s = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return n + (s[(v - 20) % 10] ?? s[v] ?? s[0]);
}

/** Build a human-readable description of when the schedule fires. */
export function describeCron(schedule: CronSchedule): string {
  const parts: string[] = [describeTime(schedule)];

  const dom = describeDayOfMonth(schedule.dayOfMonth);
  const dow = describeDayOfWeek(schedule.dayOfWeek);

  // In cron, when BOTH day-of-month and day-of-week are restricted the run
  // fires when EITHER matches. Reflect that with "or".
  if (dom && dow) {
    parts.push(`${dom} or ${dow}`);
  } else if (dom) {
    parts.push(dom);
  } else if (dow) {
    parts.push(dow);
  }

  const month = describeMonth(schedule.month);
  if (month) parts.push(month);

  const sentence = parts.join(" ");
  return sentence.charAt(0).toUpperCase() + sentence.slice(1) + ".";
}
