# game-framework-lite

一个不绑定游戏引擎的 TypeScript 小游戏框架。核心只使用 ES2022，不依赖浏览器、Node API 或第三方运行库。示例《潮汐信使》在无画面模拟、Canvas 2D、PixiJS 和 LayaAir 中共用 `examples/tide/model.ts`，三个 Web 版本共用 UI、输入、插画和精灵位置计算。

## 快速开始

需要 Node.js 24 和 npm。若本机没有全局 Node，且项目已有 `.tools/node-v24.24.0-win-x64`，可在项目根目录的 PowerShell 中仅为当前会话执行：

```powershell
$env:Path = "$PWD\.tools\node-v24.24.0-win-x64;$env:Path"
```

便携工具不入库。新克隆请安装 Node.js 24。首次运行：

```sh
npm ci
npm run dev
```

打开终端显示的地址。点击某一航道立即出发并转向，也可以用左右键换道、空格暂停。金色信件加一分，暗礁扣一点耐久，驶过 20 道航标即抵港。结算后可重看本局、重试同一航线或换种子。录制只保留在本页内存中。

## 切换渲染器

一个仓库，一份玩法，三个构建目标。每次启动开发服务或生产构建时选一个后端，不在玩家设备上下载三套引擎切换。停止开发服务后换一条命令即可，不需要改源码。`npm run dev` 默认为 Canvas 2D。

- Canvas 2D：`npm run dev:canvas`，发布用 `npm run build:canvas`，产物 `dist/demo/`（保留第一阶段路径）。
- PixiJS 8.23.0：`npm run dev:pixi`，发布用 `npm run build:pixi`，产物 `dist/pixi/`。使用 WebGLRenderer，不另开 Pixi Ticker。
- LayaAir 3.3.0：`npm run dev:laya`，发布用 `npm run build:laya`，产物 `dist/laya/`。需要 WebGL，必须整体部署，包含相对路径 `laya-engine/` 下的两份脚本。

同时体验三种产物：

```sh
npm run build:all
npm run preview:all
```

默认访问 [Canvas](http://127.0.0.1:4180/demo/)、[PixiJS](http://127.0.0.1:4180/pixi/)、[LayaAir](http://127.0.0.1:4180/laya/)。若端口已占用，以终端显示的实际端口为准。请保留目录末尾的 `/`。

`vite.config.mjs` 将 `@renderer` 静态解析到唯一实现，并在生产构建阶段校验模块图和 LayaAir 文件数量。`web/` 下的适配器可通过 `game-framework-lite/web/canvas-view`、`game-framework-lite/web/pixi`、`game-framework-lite/web/laya` 独立导入。需要其他 IDE 或原生工具链时，只需为它增加宿主工程，复用纯逻辑模块，不复制游戏。

### LayaAir 首次构建和离线使用

`scripts/laya.mjs` 从 [官方 3.3 Web 示例](https://layaair.com/3.3/demo/) 下载 `laya.core.js`、`laya.webgl_2D.js`，校验 SHA-256 后缓存至 `.tools/laya33/`。不使用 npm 上的旧版 `layaair` 包。开发、构建、`verify` 和 `size` 涉及 LayaAir 时才需要这些库，生产页面没有外部 CDN 请求。

离线可提前将相同文件放到缓存目录，或用环境变量 `LAYA_LIBS` 指向包含两份文件的本地目录。指定目录时不会联网。若官方更新文件，校验失败会停止该目标，需核实兼容性后再更新哈希。外部项目可复用 `layaLibraries()` Vite 插件，或自己将校验过的文件复制进网页旁的 `laya-engine/`。部署前按引擎授权保留所需许可证及声明。

这是 Web 运行时接入，不是 LayaAir IDE 工程或微信、抖音原生发布包。LayaAir 使用独立同源 iframe 隔离其全局舞台、视口和事件，外层页面驱动唯一的玩法时钟。宿主需允许加载同源脚本及内嵌页面。

## 测试与基准

```sh
npm run headless -- 2026
npm run verify
npm run size
```

- `headless`：自动驾驶并校验回放，参数为整数种子，不需要浏览器。默认种子 2026 应收集 20 封信，在第 1,360 帧抵港。
- `verify`：严格类型检查、Node 测试、构建 ESM 库和三个独立网页。测试覆盖生命周期、异步切换、100 条自动航线、逐帧回放、模拟 Canvas 宿主和跨刷新率输入。
- `build`：仅生成 `dist/lib` 核心和 `dist/web` 适配器及类型声明。构建后可通过本地包名 `game-framework-lite` 和 `game-framework-lite/web` 导入。
- `build:demo`：构建 `dist/demo`，执行 `npm run preview` 通过 HTTP 预览；部署只需该目录。不要直接双击 HTML 加载 ES 模块。
- `size`：Vite 内存生产构建，分别统计原始字节和逐文件 gzip 之和。每个示例都包含所用框架代码、HTML、CSS、所有 JS 分块及所需引擎文件。LayaAir 使用官方原始库，未二次压缩源码。不要把独立核心大小重复加到示例上；这不是平台首包或设备内存指标。

在任一预览 URL 后加 `?bench=1`，例如 `http://127.0.0.1:4180/pixi/?bench=1`。保持页面在前台。`route.ts` 生成与 CLI 共用的种子 2026 输入，每个宿主帧推进 4 个逻辑帧。前 20 个宿主帧预热，随后统计 320 个 `requestAnimationFrame` 间隔的 P95，最终检查逻辑帧数、得分、耐久、进度及结局。可从 `#surface` 的 `data-benchmark` 读取结果。这个指标受浏览器和显示器刷新率限制，不代表 GPU 绘制耗时或极限吞吐量。

## 从一个逻辑世界开始

在根目录新建 `.ts` 文件可直接导入 `./src/index.ts`，用 Node.js 24 运行：

```ts
import { Game, Signal, type World } from "./src/index.ts";

const services = { score: new Signal(0) };
const game = new Game(services);
const world: World<typeof services> = {
  modules: [
    ({ clock, scope, services }) => {
      clock.every(scope, 60, () => services.score.value++);
      return [
        ({ scope, services }) => {
          services.score.subscribe(scope, score => console.log(score));
        },
      ];
    },
  ],
};

await game.replace(world);
for (let tick = 0; tick < 120; tick++) game.step(1 / 60);
game.dispose(); // 输出 0、1、2；结束时自动解绑
```

### 管理归属和退出

- `Game` 持有当前 `World` 和显式注入的服务。在第一次进入前，用 `game.use((services, scope) => …)` 同步安装全局能力。不要把某一局的数据放进跨局服务，除非有意保留。
- `World.modules` 按序加载。每个 `Module` 是一个函数，可异步加载、返回一组 `Controller`。控制器同步挂载，只有返回更新函数的控制器才逐帧执行。不需要为静态节点创建控制器。
- `await game.replace(world)` 会先释放旧世界，再初始化新世界。成功返回 `true`，被替换或销毁返回 `false`，当前请求失败则释放已创建的资源并抛错。**不会恢复旧世界**，调用方负责重试或回到菜单。只有 `enter` 完成才开始调度和更新。
- `scope.defer(cleanup)` 注册同步清理，返回提前释放函数。子作用域、定时器、监听均可提前销毁，重复释放安全。清理逆序执行，即使某项失败也继续，最后抛出 `AggregateError`。
- 取消世界不会自动终止任意外部 Promise。异步代码要先登记取消动作，等待后检查 `scope.closed` 再修改状态。已加载资源尽早登记释放函数；作用域已关闭时登记会立即释放。
- `EventBus` 传递瞬时事件，`Signal` 为迟到的订阅者立即提供当前状态。快照建议使用普通数据，不直接序列化带私有字段的类实例。
- `Pool` 限制闲置数量，拒绝重复或外部归还，销毁时包括已借出的对象。`AssetManager.acquire(scope, key)` 为并发请求共用加载结果，最后一个拥有者退出时释放，加载失败可以重试。
- `StateMachine` 仅允许状态表中列出的动作。`Panels` 按父面板管理子面板，关闭父级时连带解绑子级。`tween` 使用传入的逻辑调度器，示例的暂停面板使用独立 UI 时钟，不影响回放。
- `Vector2`、`Rect`、`Circle` 为普通结构类型。`intersects` 以左上为矩形原点，要求尺寸和半径非负，边界接触也算相交。

### 时间与回放

`FixedStep.advance` 接收秒，默认固定 60 Hz，每次最多追赶 8 帧，超出部分丢弃。`Scheduler.after/every` 使用正整数逻辑帧，先于控制器更新。暂停时停止推进游戏，恢复前重置累积时间。

`InputTape` 每个逻辑帧记录一次不可变输入（含空帧），`playback` 按原顺序读取。重放时重建初始状态，使用相同的规则版本、种子、时间步长和输入，不读取系统时间、平台随机数或渲染帧率。它不是跨版本或跨物理引擎的一致性保证。

### 更换宿主

先看 `examples/tide/headless.ts` 的最小驱动，再对照 `pilot.ts` 如何处理航道指令。`paint.ts` 只在启动时用离屏 Canvas 生成独立插画，`scene.ts` 将当前模型同步到固定精灵槽位。Canvas 后端逐帧绘制；PixiJS 和 LayaAir 各自创建并复用原生精灵和纹理，不上传整帧截图。DOM 负责共享 HUD。

扩展新的 Web 后端时，实现 `web/sprites.ts` 的 `Backend.mount`，提供 `resize`、`present`、`dispose`，在 Vite 的 `targets` 里登记入口，检查构建和基准结果。精灵中心为原点、位置为逻辑像素、旋转为顺时针弧度。当前场景约定创建后不改变精灵顺序和素材，仅更新位置、显隐及旋转。原有 `attachCanvas` 仍可用于自行绘制；`attachSurface` 则统一管理指针、可见性和逐帧驱动。

本版本没有完整物理引擎、音频管线或小游戏平台 SDK。这些能力可在后续按项目需要通过服务或独立宿主接入。
