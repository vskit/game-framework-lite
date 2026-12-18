import { constants } from "node:fs";
import { copyFile, mkdir, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { directory, examples, renderer, validateId, workspace } from "./projects.mjs";

const help = `npm run game -- create <id> [canvas|pixi|laya]   创建 games/<id>，默认 canvas`;

async function create(id, key = "canvas") {
  validateId(id);
  renderer(key);
  if (examples.includes(id)) throw new Error(`${id} 是内置示例，请换一个 ID`);
  const parent = await directory("games");
  await mkdir(parent, { recursive: true });
  const root = join(parent, id);
  // Only roll back after exclusive creation: an existing project is never ours.
  try {
    await mkdir(root);
  } catch (error) {
    if (error.code === "EEXIST") throw new Error(`games/${id} 已存在，不会覆盖`);
    throw error;
  }
  try {
    for (const file of ["index.html", "tsconfig.json", "main.ts", "scene.ts", "model.ts", "model.test.ts"]) {
      await copyFile(join(workspace, "templates/web", file), join(root, file), constants.COPYFILE_EXCL);
    }
    await writeFile(join(root, "game.json"), JSON.stringify({ renderer: key }, null, 2) + "\n", { flag: "wx" });
  } catch (error) {
    await rm(root, { recursive: true, force: true });
    throw error;
  }
  console.log(`已创建 games/${id} (${key})`);
}

async function main([action, id, key, ...extra]) {
  if (!action || action === "--help") return console.log(help);
  if (action !== "create" || !id || extra.length) throw new Error(help);
  await create(id, key);
}

main(process.argv.slice(2)).catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
