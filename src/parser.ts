/**
 * Parser for standard 5-field cron expressions.
 *
 * Fields:  minute hour day-of-month month day-of-week
 * Ranges:  0-59   0-23 1-31        1-12  0-6 (0 = Sunday, 7 also allowed = Sunday)
 *
 * Supports: wildcards, single values, ranges (a-b), steps (a-b/n, a/n, every-n),
 *           lists (a,b,c), and named months/days (JAN, MON).
 * Supports macros: @yearly/@annually @monthly @weekly @daily/@midnight @hourly
 */

export interface CronField {
  /** Sorted, de-duplicated list of allowed values for this field. */
  values: number[];
  /** True when the original token was "*" (used for description + DOM/DOW logic). */
  wildcard: boolean;
}

export interface CronSchedule {
  minute: CronField;
  hour: CronField;
  dayOfMonth: CronField;
  month: CronField;
  dayOfWeek: CronField;
  /** The normalized 5-field expression that was parsed. */
  expression: string;
}

interface FieldSpec {
  name: string;
  min: number;
  max: number;
  names?: Record<string, number>;
}

const MONTH_NAMES: Record<string, number> = {
  jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6,
  jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12,
};

const DOW_NAMES: Record<string, number> = {
  sun: 0, mon: 1, tue: 2, wed: 3, thu: 4, fri: 5, sat: 6,
};

const FIELD_SPECS: FieldSpec[] = [
  { name: "minute", min: 0, max: 59 },
  { name: "hour", min: 0, max: 23 },
  { name: "day-of-month", min: 1, max: 31 },
  { name: "month", min: 1, max: 12, names: MONTH_NAMES },
  { name: "day-of-week", min: 0, max: 7, names: DOW_NAMES },
];

const MACROS: Record<string, string> = {
  "@yearly": "0 0 1 1 *",
  "@annually": "0 0 1 1 *",
  "@monthly": "0 0 1 * *",
  "@weekly": "0 0 * * 0",
  "@daily": "0 0 * * *",
  "@midnight": "0 0 * * *",
  "@hourly": "0 * * * *",
};

export class CronParseError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "CronParseError";
  }
}

function resolveName(token: string, spec: FieldSpec): number {
  const lower = token.toLowerCase();
  if (spec.names && lower in spec.names) {
    return spec.names[lower];
  }
  const num = Number(token);
  if (!Number.isInteger(num)) {
    throw new CronParseError(
      `Invalid value "${token}" in ${spec.name} field.`,
    );
  }
  return num;
}

function parseField(raw: string, spec: FieldSpec): CronField {
  const wildcard = raw === "*";
  const set = new Set<number>();

  for (const part of raw.split(",")) {
    if (part === "") {
      throw new CronParseError(`Empty element in ${spec.name} field.`);
    }

    // Split off an optional step: "<range>/<step>"
    let step = 1;
    let rangePart = part;
    const slash = part.indexOf("/");
    if (slash !== -1) {
      rangePart = part.slice(0, slash);
      const stepToken = part.slice(slash + 1);
      step = Number(stepToken);
      if (!Number.isInteger(step) || step <= 0) {
        throw new CronParseError(
          `Invalid step "${stepToken}" in ${spec.name} field.`,
        );
      }
    }

    let start: number;
    let end: number;

    if (rangePart === "*") {
      start = spec.min;
      end = spec.max;
    } else if (rangePart.includes("-")) {
      const [a, b] = rangePart.split("-");
      start = resolveName(a, spec);
      end = resolveName(b, spec);
    } else {
      start = resolveName(rangePart, spec);
      // A bare number with a step (e.g. "5/10") means "from 5 to max".
      end = slash !== -1 ? spec.max : start;
    }

    if (start < spec.min || end > spec.max || start > end) {
      throw new CronParseError(
        `Value out of range in ${spec.name} field: "${part}" ` +
          `(allowed ${spec.min}-${spec.max}).`,
      );
    }

    for (let v = start; v <= end; v += step) {
      set.add(v);
    }
  }

  let values = [...set];

  // Normalize day-of-week: 7 == 0 (Sunday).
  if (spec.name === "day-of-week") {
    values = values.map((v) => (v === 7 ? 0 : v));
  }

  values = [...new Set(values)].sort((a, b) => a - b);

  return { values, wildcard };
}

/** Parse a cron expression (5 fields or a supported @macro) into a schedule. */
export function parseCron(expression: string): CronSchedule {
  const trimmed = expression.trim();
  if (trimmed === "") {
    throw new CronParseError("Empty cron expression.");
  }

  const normalized = MACROS[trimmed.toLowerCase()] ?? trimmed;
  const fields = normalized.split(/\s+/);

  if (fields.length !== 5) {
    throw new CronParseError(
      `Expected 5 fields (or a macro like @daily), got ${fields.length}: "${expression}".`,
    );
  }

  const [minute, hour, dayOfMonth, month, dayOfWeek] = fields.map(
    (field, i) => parseField(field, FIELD_SPECS[i]),
  );

  return {
    minute,
    hour,
    dayOfMonth,
    month,
    dayOfWeek,
    expression: normalized,
  };
}
