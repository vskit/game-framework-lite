import { readFile, stat, writeFile } from "node:fs/promises";
import { parseArgs } from "node:util";
import { openRecording, recording } from "./debug.ts";
import { defaultLevel, parseLevel, type Level } from "./level.ts";
import { summary } from "./model.ts";
import { demonstration } from "./replay.ts";
import { session } from "./session.ts";

function integer(key: string, value: string, min: number, max: number) {
  const n = Number(value);
  if (!/^\d+$/.test(value) || !Number.isSafeInteger(n) || n < min || n > max) {
    throw new Error(`${key}: expected integer in [${min}, ${max}]`);
  }
  return n;
}

async function load(path: string) {
  const info = await stat(path);
  if (!info.isFile() || info.size > 8 * 1024 * 1024) throw new Error("Expected JSON file up to 8 MiB");
  return JSON.parse((await readFile(path, "utf8")).replace(/^\uFEFF/, "")) as unknown;
}

/** Without an interval, search for a winning route. With one, use a deliberately
 * blind alternating bot to exercise failure cases and compare course changes. */
async function simulate(level: Level, seed: number, interval?: number) {
  const tape = interval ? undefined : await demonstration(seed, level);
  const run = await session(seed, tape, level);
  try {
    for (let i = 0; i < 3600 && !run.finished; i++) {
      if (interval && i % interval === 0) run.input(i % (2 * interval) ? "left" : "right");
      run.step();
    }
    if (!run.finished || (tape && run.state.phase !== "won")) throw new Error(`Simulation diverged at seed ${seed}`);
    return {
      result: { seed, ...summary(run.state), reason: run.state.reason ?? null },
      file: recording(level, run.tape()),
    };
  } finally {
    run.dispose();
  }
}

async function main() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      level: { type: "string" }, seed: { type: "string" }, interval: { type: "string" },
      count: { type: "string" }, replay: { type: "string" }, at: { type: "string" },
      out: { type: "string" }, help: { type: "boolean" },
    },
  });
  if (values.help) return {
    inspect: "inspect [--level path --seed N --interval N | --replay path] [--at tick] [--out new.json]",
    batch: "batch [--level path --seed N --interval N --count 100] [--out first-loss.json]",
    policy: "Default: demonstration search. --interval 1..120: blind alternating taps.",
  };
  const [op] = positionals;
  if (positionals.length !== 1 || (op !== "inspect" && op !== "batch")) throw new Error("Expected inspect or batch (see --help)");
  if (values.replay !== undefined && (op !== "inspect" || values.seed !== undefined ||
    values.level !== undefined || values.interval !== undefined)) throw new Error("--replay supplies its own level, seed and inputs");
  if (op === "batch" && values.at !== undefined) throw new Error("--at requires inspect");
  if (op === "inspect" && values.count !== undefined) throw new Error("--count requires batch");
  const level = values.level === undefined ? defaultLevel : parseLevel(await load(values.level));
  const seed = integer("seed", values.seed ?? "2026", 0, 0xffffffff);
  const interval = values.interval === undefined ? undefined : integer("interval", values.interval, 1, 120);
  const save = (file: unknown) => writeFile(values.out!, JSON.stringify(file) + "\n", { flag: "wx" });
  if (op === "inspect") {
    const file = values.replay !== undefined ? await load(values.replay) : (await simulate(level, seed, interval)).file;
    const cursor = await openRecording(file);
    try {
      const { tape } = cursor.file;
      const tick = integer("at", values.at ?? String(tape.ticks), 0, tape.ticks);
      const state = await cursor.request({ op: "seek", tick });
      if (values.out !== undefined) await save(cursor.file);
      return { seed: tape.seed, ticks: tape.ticks, state, saved: values.out };
    } finally {
      cursor.dispose();
    }
  }
  const count = integer("count", values.count ?? "100", 1, 10_000);
  if (seed + count - 1 > 0xffffffff) throw new Error("Seed range exceeds uint32");
  const failures: Record<string, number> = {};
  let firstLoss: Awaited<ReturnType<typeof simulate>> | undefined;
  let wins = 0;
  let totalPassed = 0;
  for (let i = 0; i < count; i++) {
    const attempt = await simulate(level, seed + i, interval);
    const { result } = attempt;
    totalPassed += result.passed;
    if (result.phase === "won") wins++;
    else {
      firstLoss ??= attempt;
      const reason = result.reason!;
      failures[reason] = (failures[reason] ?? 0) + 1;
    }
  }
  if (firstLoss && values.out !== undefined) await save(firstLoss.file);
  return {
    policy: interval ? "alternating" : "search", interval, seed, count, wins,
    meanPassed: totalPassed / count, failures, firstLoss: firstLoss?.result ?? null,
    saved: firstLoss ? values.out : undefined,
  };
}

try {
  console.log(JSON.stringify(await main()));
} catch (error) {
  console.error(JSON.stringify({ error: error instanceof Error ? error.message : String(error) }));
  process.exitCode = 1;
}
