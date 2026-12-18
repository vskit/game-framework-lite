import { gzipSync } from "node:zlib";
import { build } from "vite";

// Keep every public export for standalone entries. The actual game tree-shakes normally.
async function report(name, entry, mode) {
  const result = await build({
    configFile: entry ? false : undefined,
    mode,
    base: "./",
    logLevel: "error",
    build: {
      write: false,
      rolldownOptions: entry ? { input: entry, preserveEntrySignatures: "strict" } : {},
    },
  });
  const outputs = Array.isArray(result) ? result : [result];
  let raw = 0;
  let gzip = 0;
  for (const { output } of outputs) {
    for (const file of output) {
      if (entry && file.type === "chunk" && file.isEntry && !file.exports.length) {
        throw new Error(`Missing public exports for ${entry}`);
      }
      const content = file.type === "chunk" ? file.code : file.source;
      raw += Buffer.byteLength(content);
      gzip += gzipSync(content).byteLength;
    }
  }
  console.log(`${name}: ${raw} bytes / ${gzip} bytes gzip`);
}

await report("Core (all exports)", "src/index.ts");
await report("Web clock and input", "web/canvas.ts");
await report("Canvas sprite adapter", "web/canvas-view.ts");
for (const mode of ["canvas", "pixi", "laya"]) await report(`Demo (${mode})`, undefined, mode);
