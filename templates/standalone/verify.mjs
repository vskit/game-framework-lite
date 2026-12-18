import { readFile } from "node:fs/promises";
import { parseSpec, evaluate } from "game-framework-lite/acceptance";

try {
  const spec = parseSpec(JSON.parse(await readFile("game.spec.json", "utf8")));
  if (process.argv[2] === "brief") {
    console.log(JSON.stringify({ spec }));
  } else {
    const { driver } = await import("./acceptance.ts");
    const report = await evaluate(spec, driver);
    console.log(JSON.stringify(report));
    if (!report.ok) process.exitCode = 1;
  }
} catch (error) {
  console.log(JSON.stringify({ ok: false, error: error.message }));
  process.exitCode = 1;
}
