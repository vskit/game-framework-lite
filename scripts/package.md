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

独立项目建议将 `.tgz` 和 `package-lock.json` 一同纳入版本管理。升级时安装新版本的压缩包，重新跑检查和构建。
