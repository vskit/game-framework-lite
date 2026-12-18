import { gzipSync } from "node:zlib";
import { build } from "vite";

// 独立入口保留全部导出；示例则按真实使用情况裁剪。预算不包含游戏素材和第三方引擎。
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
  return gzip;
}

const check = process.argv.includes("--check");
for (const [name, entry, limit] of [
  ["Core (all exports)", "src/index.ts", 5120],
  ["Web clock and input", "web/canvas.ts", 1024],
  ["Canvas sprite adapter", "web/canvas-view.ts", 640],
  ["Mini host", "mini/host.ts", 2048],
]) {
  const gzip = await report(name, entry);
  if (check && gzip > limit) {
    console.error(`${entry} 超过 gzip 预算：${gzip} > ${limit} 字节`);
    process.exitCode = 1;
  }
}
if (!check) {
  for (const mode of ["canvas", "pixi", "laya"]) await report(`Demo (${mode})`, undefined, mode);
}
