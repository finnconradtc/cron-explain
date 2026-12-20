import { test } from "node:test";
import assert from "node:assert/strict";
import {
  parseCron,
  describeCron,
  nextRuns,
  CronParseError,
} from "../dist/index.js";

test("parses a simple every-5-minutes expression", () => {
  const s = parseCron("*/5 * * * *");
  assert.deepEqual(s.minute.values, [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55]);
  assert.equal(s.hour.wildcard, true);
});

test("expands @daily macro", () => {
  const s = parseCron("@daily");
  assert.equal(s.expression, "0 0 * * *");
  assert.deepEqual(s.minute.values, [0]);
  assert.deepEqual(s.hour.values, [0]);
});

test("resolves named months and weekdays", () => {
  const s = parseCron("0 0 * JAN MON");
  assert.deepEqual(s.month.values, [1]);
  assert.deepEqual(s.dayOfWeek.values, [1]);
});

test("normalizes day-of-week 7 to 0 (Sunday)", () => {
  const s = parseCron("0 0 * * 7");
  assert.deepEqual(s.dayOfWeek.values, [0]);
});

test("handles ranges, lists and steps together", () => {
  const s = parseCron("0 9-17/4 * * 1-5");
  assert.deepEqual(s.hour.values, [9, 13, 17]);
  assert.deepEqual(s.dayOfWeek.values, [1, 2, 3, 4, 5]);
});

test("describes common expressions in plain English", () => {
  assert.equal(describeCron(parseCron("* * * * *")), "Every minute.");
  assert.equal(describeCron(parseCron("*/15 * * * *")), "Every 15 minutes.");
  assert.equal(
    describeCron(parseCron("0 9 * * 1-5")),
    "At 09:00 on Monday, Tuesday, Wednesday, Thursday, and Friday.",
  );
  assert.equal(
    describeCron(parseCron("30 2 1 * *")),
    "At 02:30 on the 1st.",
  );
});

test("computes the next run times after a fixed instant", () => {
  const from = new Date(2026, 0, 1, 10, 7, 30); // 2026-01-01 10:07:30 local
  const runs = nextRuns(parseCron("0 12 * * *"), from, 2);
  assert.equal(runs.length, 2);
  assert.equal(runs[0].getHours(), 12);
  assert.equal(runs[0].getMinutes(), 0);
  assert.equal(runs[0].getDate(), 1);
  assert.equal(runs[1].getDate(), 2);
});

test("next run respects every-15-minutes stepping", () => {
  const from = new Date(2026, 5, 10, 8, 3, 0);
  const runs = nextRuns(parseCron("*/15 * * * *"), from, 3);
  assert.deepEqual(
    runs.map((d) => d.getMinutes()),
    [15, 30, 45],
  );
});

test("day-of-month OR day-of-week semantics", () => {
  // Fires on the 1st of the month OR on any Monday.
  const from = new Date(2026, 0, 1, 0, 0, 0); // Thu 2026-01-01
  const runs = nextRuns(parseCron("0 0 1 * 1"), from, 3);
  // Next: Mon Jan 5, Mon Jan 12, Mon Jan 19 (Jan 1 is excluded as it is `from`).
  assert.equal(runs[0].getDate(), 5);
  assert.equal(runs[0].getDay(), 1);
});

test("rejects invalid expressions", () => {
  assert.throws(() => parseCron("* * *"), CronParseError);
  assert.throws(() => parseCron("99 * * * *"), CronParseError);
  assert.throws(() => parseCron("* * * * 9"), CronParseError);
  assert.throws(() => parseCron(""), CronParseError);
});
