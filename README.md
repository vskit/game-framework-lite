# game-framework-lite

一个不绑定游戏引擎的 TypeScript 小游戏框架。核心只使用 ES2022，不依赖浏览器、Node API 或第三方运行库。`web/` 是可选的 Canvas 2D 宿主。示例《潮汐信使》在 Node 模拟和 Web 交互中使用同一个 `examples/tide/model.ts`。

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

```sh
npm run headless -- 2026
npm run verify
npm run size
```

- `headless`：自动驾驶并校验回放，参数为整数种子，不需要浏览器。默认种子 2026 应收集 20 封信，在第 1,360 帧抵港。
- `verify`：严格类型检查、Node 测试、构建两个独立 ESM 入口和网页。测试覆盖生命周期、异步切换、100 条自动航线、逐帧回放、模拟 Canvas 宿主和跨刷新率输入。
- `build`：仅生成 `dist/lib` 核心和 `dist/web` 适配器及类型声明。构建后可通过本地包名 `game-framework-lite` 和 `game-framework-lite/web` 导入。
- `build:demo`：构建 `dist/demo`，执行 `npm run preview` 通过 HTTP 预览；部署只需该目录。不要直接双击 HTML 加载 ES 模块。
- `size`：Vite 内存生产构建，独立测量保留全部导出的核心、Web 适配器、完整示例。分别统计原始字节和逐文件 gzip 之和。示例已包含用到的框架代码，三项不能相加。这不是平台首包或设备内存指标。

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

### 时间与回放

`FixedStep.advance` 接收秒，默认固定 60 Hz，每次最多追赶 8 帧，超出部分丢弃。`Scheduler.after/every` 使用正整数逻辑帧，先于控制器更新。暂停时停止推进游戏，恢复前重置累积时间。

`InputTape` 每个逻辑帧记录一次不可变输入（含空帧），`playback` 按原顺序读取。重放时重建初始状态，使用相同的规则版本、种子、时间步长和输入，不读取系统时间、平台随机数或渲染帧率。它不是跨版本或跨物理引擎的一致性保证。

### 更换宿主

先看 `examples/tide/headless.ts` 的最小驱动，再对照 `pilot.ts` 如何把指针与键盘统一成航道编号。`main.ts` 与 `paint.ts` 只处理网页绑定和绘制。替换为其他引擎时，让其输入转换为同一组指令，按固定步长推进模型，再从 `Voyage` 读取状态更新节点即可。`attachCanvas` 返回的清理函数可以直接交给 `scope.defer`。

本版本不提供物理引擎、音频资源管线、第三方引擎或小游戏平台 SDK；这些能力可按具体项目需要通过服务或独立宿主接入。
