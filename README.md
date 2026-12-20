# cron-explain

Explain a cron expression in plain English and list the next run times — from
the command line. Zero runtime dependencies, written in TypeScript.

Ever stared at `*/15 9-17 * * 1-5` and had to think? This tells you:

```
  */15 9-17 * * 1-5
  Every 15 minutes between 09:00 and 17:00 on Monday, Tuesday, Wednesday,
  Thursday, and Friday.

  Next 5 run(s):
    Mon 2026-12-21 09:00
    Mon 2026-12-21 09:15
    ...
```

## Features

- Plain-English description of any standard 5-field cron expression.
- Lists the next _N_ run times (local time).
- Supports ranges (`9-17`), steps (`*/15`, `9-17/2`), lists (`1,15,30`),
  named months/weekdays (`JAN`, `MON`), and macros (`@daily`, `@hourly`, …).
- Correct day-of-month **OR** day-of-week semantics (the classic cron gotcha).
- `--json` output for use in scripts.
- Usable both as a CLI and as a library.

## Installation

```bash
git clone https://github.com/finnconradtc/cron-explain.git
cd cron-explain
npm install
npm run build
npm link        # optional: makes the `cron-explain` command available globally
```

Requires Node.js 18 or newer.

## Usage

```bash
cron-explain "<cron expression>" [options]
```

Options:

| Option | Description |
| --- | --- |
| `-n, --next <count>` | Number of upcoming run times to show (default: 5) |
| `--no-next` | Only print the description |
| `--json` | Output as JSON |
| `-h, --help` | Show help |
| `-v, --version` | Show version |

### Examples

```bash
cron-explain "*/15 * * * *"
cron-explain "0 9 * * 1-5" --next 3
cron-explain "0 0 1 * *" --no-next
cron-explain "@daily" --json
```

JSON output:

```bash
$ cron-explain "0 9 * * 1-5" --json --next 2
{
  "expression": "0 9 * * 1-5",
  "description": "At 09:00 on Monday, Tuesday, Wednesday, Thursday, and Friday.",
  "next": [
    "2026-12-22T08:00:00.000Z",
    "2026-12-23T08:00:00.000Z"
  ]
}
```

> Note: `next` values in JSON are ISO-8601 UTC; the human-readable output uses
> your machine's local time.

## Use as a library

```ts
import { parseCron, describeCron, nextRuns } from "cron-explain";

const schedule = parseCron("0 9 * * 1-5");
console.log(describeCron(schedule));          // "At 09:00 on Monday, ..."
console.log(nextRuns(schedule, new Date(), 3)); // [Date, Date, Date]
```

## Supported syntax

```
┌───────────── minute        (0 - 59)
│ ┌───────────── hour        (0 - 23)
│ │ ┌───────────── day-of-month (1 - 31)
│ │ │ ┌───────────── month    (1 - 12 or JAN-DEC)
│ │ │ │ ┌───────────── day-of-week (0 - 6 or SUN-SAT; 7 = Sunday)
│ │ │ │ │
* * * * *
```

Macros: `@yearly` (`@annually`), `@monthly`, `@weekly`, `@daily` (`@midnight`),
`@hourly`.

## Development

```bash
npm install
npm run build
npm test
```

## License

MIT © finnconradtc
