import { copyFile, mkdir, readFile, realpath, rm, writeFile } from "node:fs/promises";
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from "node:path";
import { manifest, packFramework } from "./pack.mjs";
import { renderer, validateId, workspace } from "./projects.mjs";

function projectPackage(name, key, filename) {
  const deps = manifest.devDependencies;
  return {
    name, version: "0.1.0", private: true, type: "module", engines: manifest.engines,
    scripts: {
      dev: "vite",
      brief: "node verify.mjs brief",
      accept: "node verify.mjs accept",
      test: 'node --test "**/*.test.ts"',
      check: "tsc --noEmit && npm test && npm run accept",
      build: "npm run check && vite build",
      preview: "vite preview",
    },
    dependencies: {
      [manifest.name]: `file:vendor/${filename}`,
      ...(key === "pixi" ? { "pixi.js": deps["pixi.js"] } : {}),
    },
    devDependencies: { "@types/node": deps["@types/node"], typescript: deps.typescript, vite: deps.vite },
  };
}

/** 一个玩法模板支持两种工程布局。只替换已知模块引用，禁止把仓库相对路径带出仓库。 */
function externalImports(text) {
  const source = text
    .replaceAll('"../../src/index.ts"', '"game-framework-lite"')
    .replaceAll('"../../web/canvas.ts"', '"game-framework-lite/web"')
    .replaceAll('"../../web/sprites.ts"', '"game-framework-lite/web/sprites"')
    .replaceAll('"../../scripts/acceptance.ts"', '"game-framework-lite/acceptance"');
  if (source.includes("../")) throw new Error("独立模板仍引用项目目录外的文件");
  return source;
}

/** 目标父目录必须已存在，且真实路径位于框架仓库之外。只回滚本次独占创建的目录。 */
export async function standalone(destination, key = "canvas") {
  renderer(key);
  const target = resolve(destination);
  const name = validateId(basename(target));
  if (name === manifest.name) throw new Error("游戏名不能与框架包名相同");
  const root = join(await realpath(dirname(target)), name);
  const rel = relative(await realpath(workspace), root);
  if (!isAbsolute(rel) && !rel.startsWith(`..${sep}`)) throw new Error("独立项目请指定仓库外目录，例如 ../my-game");
  try {
    await mkdir(root);
  } catch (error) {
    if (error.code === "EEXIST") throw new Error(`目标已存在，不会覆盖：${root}`);
    throw error;
  }
  try {
    const { path, archive } = await packFramework();
    await mkdir(join(root, "vendor"));
    await copyFile(path, join(root, "vendor", archive.filename));
    const write = (file, data) => writeFile(join(root, file), data, { flag: "wx" });
    const web = join(workspace, "templates/web");
    for (const file of ["index.html", "game.spec.json"]) await copyFile(join(web, file), join(root, file));
    for (const file of ["main.ts", "scene.ts", "model.ts", "model.test.ts", "acceptance.ts"]) {
      await write(file, externalImports(await readFile(join(web, file), "utf8")));
    }
    for (const file of ["vite.config.mjs", "tsconfig.json", "renderer.d.ts", "verify.mjs", "README.md"]) {
      await copyFile(join(workspace, "templates/standalone", file), join(root, file));
    }
    await write(".gitignore", "node_modules/\ndist/\n.tools/\n*.tsbuildinfo\n*.log\n");
    await write("game.json", JSON.stringify({ renderer: key }, null, 2) + "\n");
    await write("package.json", JSON.stringify(projectPackage(name, key, archive.filename), null, 2) + "\n");
  } catch (error) {
    await rm(root, { recursive: true, force: true });
    throw error;
  }
  console.log(`已创建独立项目 ${root} (${key})\n进入该目录后执行 npm install 和 npm run dev`);
  return root;
}
