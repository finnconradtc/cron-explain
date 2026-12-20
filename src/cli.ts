#!/usr/bin/env node
/** Command-line interface for cron-explain. */
import { parseCron, CronParseError } from "./parser.js";
import { describeCron } from "./describe.js";
import { nextRuns } from "./next.js";

const VERSION = "1.0.0";

const HELP = `cron-explain - explain a cron expression in plain English

Usage:
  cron-explain "<cron expression>" [options]

Options:
  -n, --next <count>   Number of upcoming run times to show (default: 5)
      --no-next        Only print the description, no run times
      --json           Output as JSON
  -h, --help           Show this help
  -v, --version        Show version

Examples:
  cron-explain "*/15 * * * *"
  cron-explain "0 9 * * 1-5" --next 3
  cron-explain "@daily" --json
`;

interface Options {
  expression?: string;
  next: number;
  showNext: boolean;
  json: boolean;
}

function parseArgs(argv: string[]): Options {
  const opts: Options = { next: 5, showNext: true, json: false };

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    switch (arg) {
      case "-h":
      case "--help":
        process.stdout.write(HELP);
        process.exit(0);
        break;
      case "-v":
      case "--version":
        process.stdout.write(VERSION + "\n");
        process.exit(0);
        break;
      case "--json":
        opts.json = true;
        break;
      case "--no-next":
        opts.showNext = false;
        break;
      case "-n":
      case "--next": {
        const value = argv[++i];
        const n = Number(value);
        if (!Number.isInteger(n) || n < 0) {
          fail(`--next expects a non-negative integer, got "${value}".`);
        }
        opts.next = n;
        break;
      }
      default:
        if (arg.startsWith("-")) {
          fail(`Unknown option "${arg}". Try --help.`);
        }
        if (opts.expression === undefined) {
          opts.expression = arg;
        } else {
          // Allow an unquoted 5-field expression to be joined back together.
          opts.expression += " " + arg;
        }
    }
  }

  return opts;
}

function fail(message: string): never {
  process.stderr.write(`cron-explain: ${message}\n`);
  process.exit(1);
}

function main(): void {
  const opts = parseArgs(process.argv.slice(2));

  if (!opts.expression) {
    process.stderr.write(HELP);
    process.exit(1);
  }

  let schedule;
  try {
    schedule = parseCron(opts.expression);
  } catch (err) {
    if (err instanceof CronParseError) {
      fail(err.message);
    }
    throw err;
  }

  const description = describeCron(schedule);
  const runs =
    opts.showNext && opts.next > 0
      ? nextRuns(schedule, new Date(), opts.next)
      : [];

  if (opts.json) {
    process.stdout.write(
      JSON.stringify(
        {
          expression: schedule.expression,
          description,
          next: runs.map((d) => d.toISOString()),
        },
        null,
        2,
      ) + "\n",
    );
    return;
  }

  process.stdout.write(`\n  ${schedule.expression}\n`);
  process.stdout.write(`  ${description}\n`);

  if (runs.length > 0) {
    process.stdout.write(`\n  Next ${runs.length} run(s):\n`);
    for (const d of runs) {
      process.stdout.write(`    ${formatLocal(d)}\n`);
    }
  }
  process.stdout.write("\n");
}

function formatLocal(d: Date): string {
  const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const p = (n: number) => n.toString().padStart(2, "0");
  return (
    `${days[d.getDay()]} ${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ` +
    `${p(d.getHours())}:${p(d.getMinutes())}`
  );
}

main();
