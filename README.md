# game-framework-lite

一个面向 2D 小游戏的轻量 TypeScript 框架。把规则写成可在 Node.js 中运行的纯逻辑，由宿主提供输入、时钟、绘制和存储。换渲染器时，计分、碰撞和回放规则可以保持不变。

核心只依赖 ES2022，没有第三方运行时依赖。Web 项目默认使用 Canvas 2D，也可以在开发或构建时选择 PixiJS 或 LayaAir。每份产物只包含选中的渲染后端。微信和抖音小游戏使用独立的原生 Canvas 宿主。

## 先跑起来

安装 Node.js 24 和 npm，在仓库根目录执行：

```sh
npm ci
npm run game -- create my-game
npm run game -- dev my-game
```

打开终端显示的地址。第一次创建后，直接修改 `games/my-game/`，不需要再次执行 `create`。只想体验内置示例可以跳过创建，执行 `npm run dev`。

如果 Windows 上没有全局 Node，但本地已有便携版，可先在 PowerShell 执行 `$env:Path = "$PWD\.tools\node-v24.24.0-win-x64;$env:Path"`。新克隆不含便携工具。

**从哪里开始改？** 改规则看 [model.ts](templates/web/model.ts)，改画面看 [scene.ts](templates/web/scene.ts)，改输入和帧循环看 [main.ts](templates/web/main.ts)。链接指向模板，实际开发请编辑 `games/my-game/` 里的副本。

## 目录职责

### 框架与平台

- [src/](src/README.md) — **跨平台核心**。提供世界与作用域、事件、固定步长、回放、资源管理、碰撞、相机和动效。公共 API 从 [src/index.ts](src/index.ts) 导出，不引用浏览器或引擎对象。
- [web/](web/README.md) — **浏览器适配**。处理指针、窗口尺寸、页面生命周期和音效；三个渲染器实现同一个 [Backend 接口](web/sprites.ts)。
- [mini/](mini/README.md) — **原生小游戏适配**。封装平台 API、安全区、触摸、Canvas 绘制、音效与存储，不依赖 DOM。

### 游戏与模板

- [templates/web/](templates/web/) — `create` 复制的起始项目。在这里修改模板只影响以后创建的游戏。
- `games/<id>/` — 自己的游戏。第一次创建时生成，包含独立的 `index.html`、`game.json`、玩法、画面和测试。新游戏源码可以提交到 Git。
- [examples/](examples/) — 随仓库维护的完整示例和回归用例。每个示例自带页面、资源、入口及说明。详见 [跃龙门：跨端发布与回放调试](examples/dragon/README.md) 和 [潮汐信使：逻辑与画面分离](examples/tide/README.md)。

### 工具与产物

- [scripts/](scripts/README.md) — 共用的 [项目命令](scripts/game.mjs)、[玩法验收](scripts/acceptance.ts)、[构建配置](scripts/projects.mjs)、引擎库校验、包体统计和脚手架验证。只服务于一个游戏的工具放在该游戏目录。
- [tests/](tests/) — 框架单测、宿主模拟、脚手架和内置示例回归测试。新游戏自己的测试放在 `games/<id>/`。
- `dist/` — 自动生成的库、类型声明及各平台发布包。重建会更新对应目录，不在这里修改源码。
- `node_modules/` 是 npm 安装的依赖；`.tools/` 存放本地工具、引擎缓存和离线验证截图；`coverage/` 是可选覆盖率报告。这些目录不入库。

根目录只放仓库级文件：[package.json](package.json) 定义命令与包导出，`package-lock.json` 锁定依赖，[vite.config.mjs](vite.config.mjs) 保留示例启动方式。`tsconfig.json` 是核心编译配置，`tsconfig.web.json` 和 `tsconfig.mini.json` 分别构建两个适配层，`tsconfig.app.json` 用于应用与测试的类型检查。

## 一帧如何运行

1. 宿主把触摸或按键转换成玩法指令，将经过的秒数交给 `FixedStep`。
2. `FixedStep` 默认按 60 Hz 推进逻辑。一帧画面可能对应零次或多次逻辑更新。简单游戏直接调用 `step`；有场景切换时可用 `Game` 管理 `World`，通过 `Scope` 统一释放资源。
3. `scene.sync` 把最新状态映射到精灵，`renderer.present()` 绘制一次。回放和单元测试直接推进逻辑，不需要启动渲染器。

只想使用框架核心？参见 [最小逻辑世界与 API 用法](src/README.md)。这个仓库是源码工作区，脚手架复用根目录依赖，不生成独立 npm 包，也不提供完整刚体引擎或平台 SDK。

## 开发与发布

以下命令均在根目录执行。开发和预览服务用 `Ctrl+C` 停止。

```sh
npm run game -- list
npm run game -- check my-game
npm run game -- dev my-game pixi
npm run game -- build my-game canvas
npm run game -- preview my-game canvas
```

- `create <id> [canvas|pixi|laya]` 不覆盖已有目录。ID 长 1–48 个字符，以小写字母开头，只含小写字母、数字和连字符；不能占用内置示例 ID 或系统设备名。
- `game.json` 保存默认后端和验收开关，如 `{"renderer":"canvas","acceptance":true}`。命令行指定的后端仅本次生效。`@renderer` 在构建时解析，玩法模块不需要判断引擎类型。
- `build my-game all` 先检查新游戏，再分别生成三份 Web 产物。只部署 `dist/games/my-game/<后端>/` 中所选的整份目录。首次使用 LayaAir 需下载校验过的脚本，详见 [离线配置](web/README.md)。
- 脚手架目前只生成 Web 项目。移植到原生小游戏需要接入 [mini 宿主](mini/README.md)，不能将 Web 产物直接导入平台开发者工具。

## 用 AI 协作开发

新项目用 `game.spec.json` 描述目标、操作、玩法规则和固定输入用例，用 `acceptance.ts` 连接真实模型。修改前先读规格，修改后检查关键帧：

```sh
npm run --silent game -- brief my-game
npm run --silent game -- accept my-game
```

两条命令都输出 JSON。`brief` 不执行游戏代码；`accept` 在 Node 中重放用例，报告不符合预期的帧号和状态字段。新项目的 `check` 和 `build` 默认运行验收。详见 [AI 任务示例、组件复用、规格格式及旧项目接入](scripts/README.md)。

## 维护框架

- `npm run check` / `npm test`：类型检查和仓库测试。自建游戏单独运行 `npm run game -- check <id>`。
- `npm run build`：生成 `dist/lib/`、`dist/web/`、`dist/mini/` 和类型声明。构建后可在本地通过 `game-framework-lite`、`game-framework-lite/web` 及 `game-framework-lite/mini/host` 等入口导入。
- `npm run verify`：检查、测试、运行 `verify:examples` 玩法验收、构建库与内置示例，再运行原生小游戏模拟验证和临时脚手架验证。不会遍历或重建自建游戏，也不替代真机测试。
- `npm run size`：分别报告核心、适配器和完整示例的原始字节数与逐文件 gzip 之和。完整示例已含所用框架代码，无需重复相加。
