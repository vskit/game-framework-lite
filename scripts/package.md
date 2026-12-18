# game-framework-lite

面向 2D 小游戏的 TypeScript 框架。此包只包含 ESM、类型声明和开发工具，不含示例资源。用 `npm install ./vendor/game-framework-lite-版本号.tgz` 从本地安装。

```ts
import { FixedStep } from "game-framework-lite";

const clock = new FixedStep(60);
let position = 0;
clock.advance(1 / 30, dt => { position += 120 * dt; });
console.log(position); // 两个逻辑帧，共移动 4 个单位
```

- `game-framework-lite`：独立于 DOM 的逻辑核心，不依赖渲染器。
- `game-framework-lite/web`：浏览器时钟、指针和画布适配。
- `game-framework-lite/web/canvas-view`、`/web/pixi`、`/web/laya`：按需选择一个 `backend`。只有 PixiJS 后端需要额外安装 `pixi.js@8.23.0`。LayaAir 后端需在页面旁部署 `laya-engine/` 脚本。
- `game-framework-lite/mini/host`、`/mini/services`：原生小游戏 Canvas 宿主和平台服务。
- `game-framework-lite/acceptance`：开发期的 `parseSpec`、`evaluate` 和 `AcceptanceDriver` 类型，勿从游戏运行时入口导入。
- `game-framework-lite/vite`：可选的构建配置。已有 Vite 工程可在 `vite.config.mjs` 中使用以下配置，并从 `@renderer` 导入 `backend`。它按后端输出到 `dist/canvas/`、`dist/pixi/` 或 `dist/laya/`，重建时会清空对应目录。

```js
import { standaloneConfig } from "game-framework-lite/vite";

export default env => standaloneConfig(env, "canvas");
```

配置只用于开发和构建，不是游戏运行时依赖。使用 `vite build --mode pixi` 临时选择 PixiJS。`--mode laya` 会自动准备所需脚本，支持通过 `LAYA_LIBS` 指定已校验的本地引擎目录。

独立项目建议将 `.tgz` 和 `package-lock.json` 一同纳入版本管理。升级时安装新版本的压缩包，重新跑检查和构建。
