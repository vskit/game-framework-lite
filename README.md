# game-framework-lite

一个面向 2D 小游戏的轻量 TypeScript 框架。把规则写成可在 Node.js 中运行的纯逻辑，由宿主提供输入、时钟、绘制和存储。换渲染器时，计分、碰撞和回放规则可以保持不变。

核心只依赖 ES2022，没有第三方运行时依赖。Web 项目默认使用 Canvas 2D，也可以在开发或构建时选择 PixiJS 或 LayaAir。每份产物只包含选中的渲染后端。微信和抖音小游戏使用独立的原生 Canvas 宿主。

## 先跑起来

安装 Node.js 24 和 npm，在框架仓库根目录执行 `npm ci`。如果 Windows 上只有本地便携版 Node，可先在 PowerShell 执行 `$env:Path = "$PWD\.tools\node-v24.24.0-win-x64;$env:Path"`。新克隆不含便携工具。

**独立游戏项目**：适合单独建库、交付或锁定框架版本。以下命令在框架仓库旁创建一个新目录：

```sh
npm run game -- standalone ../my-game
cd ../my-game
npm install
npm run dev
```

新项目通过 `file:vendor/game-framework-lite-<版本>.tgz` 安装框架，不链接原仓库。提交游戏源码时一并提交 `vendor/` 和首次安装生成的 `package-lock.json`。其他机器可直接在游戏目录执行 `npm ci`。查看[独立项目命令与升级说明](templates/standalone/README.md)。

**仓库内开发**：适合同时修改框架和游戏。以下命令从框架仓库根目录运行，直接使用当前源码和依赖：

```sh
npm run game -- create my-game
npm run game -- dev my-game
```

打开终端显示的地址。第一次创建后，直接修改 `games/my-game/`，不需要再次执行 `create`。只想体验内置示例可以跳过创建，执行 `npm run dev`。

**从哪里开始改？** 改规则看 [model.ts](templates/web/model.ts)，改画面看 [scene.ts](templates/web/scene.ts)，改输入和帧循环看 [main.ts](templates/web/main.ts)。链接指向模板，实际开发请编辑游戏目录里的副本。

## 目录职责

### 框架与平台

- [src/](src/README.md) — **跨平台核心**。提供世界与作用域、事件、固定步长、回放、资源管理、碰撞、相机和动效。公共 API 从 [src/index.ts](src/index.ts) 导出，不引用浏览器或引擎对象。
- [web/](web/README.md) — **浏览器适配**。处理指针、窗口尺寸、页面生命周期和音效；三个渲染器实现同一个 [Backend 接口](web/sprites.ts)。
- [mini/](mini/README.md) — **原生小游戏适配**。封装平台 API、安全区、触摸、Canvas 绘制、音效与存储，不依赖 DOM。

### 游戏与模板

- [templates/web/](templates/web/) — 两种创建方式共用的玩法模板。[templates/standalone/](templates/standalone/README.md) 提供独立项目所需的 Vite、类型检查和验收配置。
- [games/](games/) — 仓库内的游戏项目，每个项目独立管理页面、配置、素材、玩法和测试。已有项目[跃龙门](games/dragon/README.md)用 `npm run game -- dev dragon` 启动。
- [examples/](examples/) — 轻量跳台示例[云芽跳跳](examples/sprout/README.md)，展示玩法与渲染分离。`npm run dev`、`npm run build:all` 和 `npm run size` 默认使用它。

### 工具与产物

- [scripts/](scripts/README.md) — 共用的 [项目命令](scripts/game.mjs)、[玩法验收](scripts/acceptance.ts)、[构建配置](scripts/projects.mjs)、引擎库校验、包体统计和脚手架验证。只服务于一个游戏的工具放在该游戏目录。
- [tests/](tests/) — 框架单测、宿主模拟、脚手架和内置示例回归测试。新游戏自己的测试放在 `games/<id>/`。
- `dist/` — 自动生成的库、类型声明及各平台发布包。重建会更新对应目录，不在这里修改源码。
- `node_modules/` 是 npm 安装的依赖；`.tools/` 存放本地工具、引擎缓存和离线验证截图；`coverage/` 是可选覆盖率报告。这些目录不入库。

根目录只放仓库级文件：[package.json](package.json) 定义命令与公开入口，`package-lock.json` 锁定依赖，[vite.config.mjs](vite.config.mjs) 保留示例启动方式。`tsconfig.json`、`tsconfig.web.json`、`tsconfig.mini.json` 分别用于独立编译核心和两个适配层，`tsconfig.app.json` 检查应用与测试。完整库与安装包共用[打包编译配置](scripts/tsconfig.package.json)。

## 一帧如何运行

1. 宿主把触摸或按键转换成玩法指令，将经过的秒数交给 `FixedStep`。
2. `FixedStep` 默认按 60 Hz 推进逻辑。一帧画面可能对应零次或多次逻辑更新。简单游戏直接调用 `step`；有场景切换时可用 `Game` 管理 `World`，通过 `Scope` 统一释放资源。
3. `scene.sync` 把最新状态映射到精灵，`renderer.present()` 绘制一次。回放和单元测试直接推进逻辑，不需要启动渲染器。

只想使用框架核心？参见 [最小逻辑世界与 API 用法](src/README.md)。本框架不提供完整刚体引擎或平台 SDK。

## 1.x 兼容约定

游戏代码通过包名和[公开子入口](scripts/package.md)使用框架。1.x 保留现有公开调用方式，新增可选能力用次版本，破坏兼容的修改用主版本。渲染器对接以 `Backend`、`Renderer2D` 和 `Stage2D` 为准，不依赖具体引擎对象。示例源码、构建目录、内部模块和第三方引擎版本不在兼容范围内。

从 0.9 升级时，先检查[异步资源取消](src/README.md#资源和对象复用)与[渲染器卸载](web/README.md#挂载与卸载)。独立项目需要替换 `vendor/` 中引用的安装包并更新锁文件；仓库内项目直接使用新源码。升级后重新运行游戏自己的测试与固定输入验收，框架版本不保证不同玩法版本的录像结果相同。

## 开发与发布

### 独立项目

`standalone <目标目录> [canvas|pixi|laya]` 只创建新项目，不搬移已有源码。父目录需已存在，目标必须位于框架仓库外，目录名遵循下方 ID 规则且不能与框架同名。默认 Canvas 版不安装 PixiJS；创建时指定 `pixi` 会声明所需依赖。已有独立项目可运行 `npm install pixi.js@8.23.0` 再切换。LayaAir 的脚本在首次使用时单独下载并校验。

在**游戏目录**执行 `npm run build` 构建默认后端，或 `npm run build -- --mode laya` 临时切换。`dev` 和 `preview` 同样支持 `--mode`。部署时仅需 `dist/<后端>/`，不上传 `vendor/` 和开发工具。

若已有其他工程，只想接入框架，在框架仓库执行 `npm run pack:framework`，将 `dist/packages/` 中的 `.tgz` 复制到目标工程，用 `npm install ./vendor/实际文件名.tgz` 安装。参考 [npm 包入口](scripts/package.md)。此命令仅生成本地安装包，不发布到注册表。

### 仓库内项目

以下命令均在框架根目录执行。开发和预览服务用 `Ctrl+C` 停止。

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

新项目用 `game.spec.json` 描述目标、操作、玩法规则和固定输入用例，用 `acceptance.ts` 连接真实模型。独立项目直接执行 `npm run --silent brief` 和 `npm run --silent accept`。仓库内项目按 ID 调用：

```sh
npm run --silent game -- brief my-game
npm run --silent game -- accept my-game
```

两条命令都输出 JSON。`brief` 不执行游戏代码；`accept` 在 Node 中重放用例，报告不符合预期的帧号和状态字段。新项目的 `check` 和 `build` 默认运行验收。详见 [AI 任务示例、组件复用、规格格式及旧项目接入](scripts/README.md)。

## 维护框架

- `npm run check` / `npm test`：类型检查和仓库测试。自建游戏单独运行 `npm run game -- check <id>`。
- `npm run build`：生成 `dist/src/`、`dist/web/`、`dist/mini/`、`dist/scripts/` 和类型声明。本地和安装包使用同一份[公开入口清单](package.json)。从 0.9 升级时，若曾直接引用 `dist/lib/`，请改为从 `game-framework-lite` 导入；旧构建目录不会自动更新。
- `npm run verify:package`：在仓库外仅安装框架，检查运行时导出和类型声明。核心、原生宿主及验收器只用 ES2022 类型；浏览器端另加 DOM 类型，不靠已安装的引擎或 Vite 补全声明。
- `npm run verify:stability`：运行[千局压力检查与 gzip 预算](scripts/README.md#框架稳定性回归)。也可用 `npm run stress` 单独检查生命周期。
- `npm run verify`：验证框架、宿主、内置示例、脚手架和离线安装包，不构建 `games/` 下的已有项目。游戏验证单独运行，例如 `npm run verify:dragon` 包含三种 Web 构建及微信、抖音小游戏模拟验证，不替代真机测试。
- `npm run verify:standalone`：在系统临时目录生成独立项目，安装依赖、移动后离线重装、检查开发服务与预览、构建三个后端，最后清理。首次获取工具和引擎依赖可能需要联网，故不并入常规验证。
- `npm run size`：分别报告核心、适配器和完整示例的原始字节数与逐文件 gzip 之和。完整示例已含所用框架代码，无需重复相加。
