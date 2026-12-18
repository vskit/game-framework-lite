# game-framework-lite

一个不绑定游戏引擎的 TypeScript 小游戏框架。核心只使用 ES2022，不依赖浏览器、Node API 或第三方运行库。默认游戏《跃龙门》和回归示例《潮汐信使》均可无画面运行，也可以分别用 Canvas 2D、PixiJS、LayaAir 发布到 Web。《跃龙门》还可构建为微信、抖音小游戏原生 Canvas 2D 工程。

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

打开终端显示的地址。点按画面左半边或右半边向对应方向跳跃，也可使用 `←`、`→` 或 `A`、`D`。空中可以继续点按，每次重置跳跃速度；单跳不够越过第一排石头。空格或 Esc 暂停、继续。点击「示范」可以先看一次正常输入通关。

避开石头和两岸，越过七排岩石后从龙门正中跃过。失败可从最近检查点复活，或重玩、换水道、回放本局。回放默认只在内存里保留，开发调试台可导出。最高过关数和声音开关按水道配置保存在当前站点的 `localStorage`，存储不可用时仍能游玩。示范和回放不写成绩。

## 创建自己的 Web 小游戏

在仓库根目录执行，复用已有的 `src/`、`web/`、TypeScript 和 Vite，不需要在新目录里再安装依赖：

```sh
npm run game -- create star-boat
npm run game -- dev star-boat
```

打开终端显示的地址即可玩《拾星小舟》。点按三条航道或用左右方向键移动，空格回中。接完 10 颗星后再次点按可重玩。按 `Ctrl+C` 结束开发服务。要改用其他渲染器，或检查、发布游戏：

```sh
npm run game -- list
npm run game -- check star-boat
npm run game -- dev star-boat pixi
npm run game -- build star-boat all
npm run game -- preview star-boat laya
```

- `create <id> [canvas|pixi|laya]` 从 `templates/web/` 创建 `games/<id>/`，同名目录不会覆盖。ID 用小写字母开头，限 1–48 个小写字母、数字和连字符，不可用 Windows 设备名或内置示例 ID。新游戏源码可单独提交到 Git。
- `game.json` 只配置默认后端，例如 `{"renderer":"canvas"}`。`dev`、`build`、`preview` 末尾可指定单个后端，只对本次生效。`build` 还支持 `all`，每个目标独立输出到 `dist/games/<id>/<后端>/`。重新构建会清空对应产物目录，上线时只部署选中的整个目录。
- `model.ts` 存放与渲染无关的规则，`model.test.ts` 可以直接用 Node 运行。`scene.ts` 定义精灵和画面同步，`main.ts` 连接时钟、输入和 `@renderer`，`index.html` 包含标题、布局和提示。可以修改所有文件，无需注册项目；保留 `main.ts` 作为入口，公共代码放在游戏目录之外。
- `check <id>` 对该项目运行 TypeScript 检查及 `**/*.test.ts`。新项目的 `build` 在输出之前自动检查一次。仓库级 `npm run verify` 验证模板，不遍历你正在开发的游戏。
- `dev`、`build` 和 `preview` 也支持 `dragon`、`tide`，沿用原有发布路径。例如 `npm run game -- dev dragon laya`。内置示例用 `npm run check` 和 `npm test` 检查。

当前脚手架生成仓库内的 Web 项目，不生成独立 npm 工程或原生小游戏工程。下文微信、抖音构建命令仍针对《跃龙门》。

## 微信与抖音小游戏

在仓库根目录执行 `npm run build:mini` 同时生成两份工程，不需要启动 Web 服务或安装 Cocos。只需要一个平台时：

- **微信**：`npm run build:wechat`，用微信开发者工具导入 `dist/wechat/`，项目类型为小游戏。默认 `touristappid` 仅是占位值，按工具要求选择测试号或提供自己的小游戏 AppID。
- **抖音**：`npm run build:douyin`，用抖音开发者工具导入 `dist/douyin/`，选择小游戏。默认 AppID 留空，在导入时填写，或先设置环境变量再构建。

导入包含 `game.js`、`game.json`、`project.config.json` 的目录，**不要导入仓库根目录或 `dist/`**。`images/` 和 `audio/` 必须随包保留。生成目录不入 Git，重新构建会更新公共项目配置，保留 IDE 私有配置。建议在本机 PowerShell 会话中设置公开的 AppID，不需要 AppSecret：

```powershell
$env:WX_APPID = "你的微信小游戏AppID"
$env:TT_APPID = "你的抖音小游戏AppID"
npm run build:mini
```

小游戏与 Web 共用 `level.json`、`model.ts`、`session.ts`、`scene.ts` 和 `player.ts`，包括关卡、判定、相机、回放及最高成绩规则。`mini-entry.ts` 在构建时绑定 `wx` 或 `tt`，`mini-game.ts` 和 `mini-hud.ts` 在首个上屏画布中绘制精灵、操作提示、暂停与结算。原生端没有 DOM、浏览器调试台或 WebView，不打包 PixiJS、LayaAir。`@napi-rs/canvas` 仅供本地构建、离线绘制测试使用；安装依赖时请保留当前系统的可选原生二进制包。

宿主 `mini/host.ts` 按照安全区和菜单胶囊位置等比缩放 800×1600 画面，忽略留白触摸，处理 `clientX/Y` 与 `screenX/Y`。运行时使用本地 PNG、WAV 和平台同步存储。两个平台各自保存成绩与开关，不跨平台同步。切到后台时停止帧循环与音效，飞行中的局返回前台后需点「继续」。

`images/` 包含 7 张贴图，其中 `sheet.png` 合并了锦鲤的 5 个姿态、两种岩石、水纹、气泡、花瓣和闪光。Web 启动时解码 5 张 WebP 并生成图集，小游戏在构建时预先绘制，运行时直接加载 PNG。两端共用 `examples/dragon/sheet.ts` 的 512×128 布局和 `art.ts` 的绘制逻辑。合图减少了贴图数量，不保证压缩后的包体更小。

### 离线验证与真机检查

`npm run verify:mini` 重建两份工程，在独立 JS 环境中分别提供模拟的 `wx`、`tt` 和帧时钟，直接执行生成的 `game.js`，解码 PNG 并实际绘制，校验音频文件头、触控、暂停、复活、存档与示范通关。执行 `node scripts/verify-mini.mjs --screens` 可将模拟画面写到 `.tools/screens/`。构建报告是生成文件的原始字节合计，不是平台上传时显示的压缩包大小。

此检查不替代官方开发者工具和设备验收。导入后请在目标平台确认：

1. 竖屏下状态栏与胶囊不遮挡按钮，左右点按方向正确，声音开关可用。
2. 连跳中切到后台再回来，确认显示暂停，不会因补帧落水。失败后验证复活、回放和重开。
3. 默认水道的「示范」应越过 7 道、跳跃 27 次、复活 0 次；示范不应覆盖实玩最高成绩。重新启动后确认本地设置保留。
4. 分别检查 iOS、Android 的字体、图片、声音和包体。真机预览、上传和发布需要平台账号与对应 AppID，仓库脚本不执行上传。

平台参考：[微信小游戏入门](https://developers.weixin.qq.com/minigame/dev/guide/develop/start.html)、[微信工程配置](https://developers.weixin.qq.com/minigame/dev/devtools/projectconfig.html)、[抖音小游戏开发指南](https://developer.open-douyin.com/docs/resource/zh-CN/mini-game/develop/guide/dev-guide/bytedance-mini-game)、[抖音项目配置](https://developer.open-douyin.com/docs/resource/zh-CN/mini-game/develop/dev-tools/code-edit/project-config)。

## 调试一局《跃龙门》

运行 `npm run dev`，在终端给出的开发地址后加 `?debug=1`。也适用于 `dev:pixi` 和 `dev:laya`。调试台只在开发服务器启用，`?bench=1` 优先；生产构建检查调试台与命令行模块不进入页面。

1. 点击「导入录像」，选择 `examples/dragon/stone-73.replay.json`。默认停在第 73 帧：锦鲤碰到第二排中间的岩石，位置约 `(54.70, 673.17)`。
2. 点击「上一帧」回到 72 帧，此时还在飞行。红圈是鱼的碰撞范围，黄框是石头，绿线是龙门有效区。再点「下一帧」重现撞石。
3. 点击「返回实玩」回到检查前的游戏。也可以自己玩一局后点「检查本局」，拖动进度条，或「导出录像」保存可在其他渲染器和 Node 中读取的 JSON。录像是控制输入和关卡数据，不是视频。

### 命令行与自动化

在仓库根目录执行。`--silent` 使标准输出只有一个 JSON 对象，参数错误和录像校验错误输出到标准错误，退出码为 1；正常撞石是模拟结果，退出码为 0。

```sh
npm run --silent lab -- inspect --replay examples/dragon/stone-73.replay.json --at 72
npm run --silent lab -- inspect --level examples/dragon/practice.json --seed 2026 --out practice-run.json
npm run --silent lab -- batch --seed 0 --count 10000
npm run --silent lab -- batch --seed 0 --count 1000 --interval 14 --out first-loss.json
```

- `inspect` 返回 `seed`、录像总帧数 `ticks` 和指定帧的 `state`，包含位置、速度、屏幕坐标、相机高度、岩石、过关数和失败原因。省略 `--at` 看最后一帧。`--out` 保存完整录像，不截断到检查位置。`--replay` 使用内嵌关卡、种子和输入，不能和 `--level`、`--seed`、`--interval` 混用。
- `batch` 从无符号 32 位种子 `--seed`（默认 2026）开始连续模拟 `--count` 局（默认 100，最多 10000），返回通关数、平均过关数、失败分类及第一次失败。只有发生失败时才写 `--out`。输出文件一律不覆盖已有文件。
- 默认策略按每 14 帧一次的节奏搜索方向，并在真实玩法模型中重放。搜索失败会报错并给出种子，不等价于关卡无解。指定 `--interval 1..120` 后改用不看障碍的机器人，从右跳起交替左右。它适合比较不同配置，通关率不代表真实玩家水平。

### 关卡与录像协议

`examples/dragon/level.json` 是默认水道；`practice.json` 是三排练习样例。修改默认文件会影响开发页和下一次构建。只想离线试算，可给 CLI 传 `--level`，不需要修改工程。

- `rows` 包含 1–24 排，每项为 `null`（按种子生成），或三个从小到大的整数 X 坐标，范围 `[-365,365]`，相邻至少相距 65。固定某一排不会打乱后面随机行的抽样顺序。
- `gap` 为排距，整数 300–900；`gateOffset` 是最后一排到龙门的距离，至少 `ceil(gap / 2) + 100`，最多 1000。校验仅保证数据合法，不保证可通关。
- 录像格式为 `{ format: "dragon/1", level, tape: { seed, ticks, commands } }`。`commands` 按 `tick` 递增，每帧至多一个 `input`：`left`、`right` 或 `revive`。位置 0 是初始状态，命令 `tick: 0` 在推进到位置 1 时消费。等待首次点按和暂停不占逻辑帧。导入限制为 8 MiB、100000 帧，先重放校验全局，再开放检查。规则或随机算法变化时需要更新格式版本。
- 核心 `parseReplay` 负责解析外部输入，`replayCursor` 顺序前进、倒退时重建世界，避免复制引擎实例。游戏侧 `openRecording` 增加格式、关卡、合法输入检查，返回独立的 JSON 状态副本。

调试页控制台可以直接调用 `window.dragonLab`。先玩几秒再捕获，或用 `await dragonLab.load(file)` 加载录像对象。`export()` 返回可序列化副本。

```js
await dragonLab.capture();
await dragonLab.request({ op: "seek", tick: 0 });
await dragonLab.request({ op: "step" });
await dragonLab.request({ op: "inspect" });
await dragonLab.resume();
```

### 《跃龙门》迁移边界

- `examples/dragon/model.ts` 保留原作 800×1600、正 Y 朝上、出生点 `(0,-200)`、首排高度 100、间隔 600、每排 3 块石头、龙门高度 4200。用 60 Hz 线性阻尼、重力和圆对矩形碰撞近似 Cocos 刚体；种子排布、相机跟随和门内判定经过调整，不保证 Box2D 轨迹逐帧相同。
- `session.ts` 隔离暂停、录制和回放；`replay.ts` 搜索可行的点按序列，通过同一个 `step()` 驱动示范，不跳关、不修改鱼的位置。`scene.ts` 负责镜头投影、瀑布滚动、气泡、岩石与化龙。`main.ts` 连接 Web 服务、控制按钮和渲染器。
- `examples/dragon/assets/` 的五张 WebP 来自原 `fish-to-dragon-master/assets/Pictures/` 的 `koifish`、`dragon_gate`、`dragon`、`stone1`、`stone3` PNG，已裁边和压缩。瀑布、山景与提示音重新制作。构建不需要原工程或 Cocos。复用框架不代表获得这些游戏素材的分发许可。
- 本阶段不包含原作的抖音广告、录屏或分享 SDK。复活无需广告。使用其他平台时替换宿主的输入、生命周期、存储、音效及绘制实现；当前 Web 表现使用 DOM 和离屏 Canvas，不可直接当成原生小游戏包。

## 切换 Web 渲染器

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

旧示例《潮汐信使》使用 `npm run dev:tide` 或 `npm run dev -- --mode tide-pixi`、`npm run dev -- --mode tide-laya`。`npm run build:tide` 生成 `dist/tide-demo/`、`dist/tide-pixi/`、`dist/tide-laya/`。用同一个预览服务访问对应子目录。点击航道换道，收集信件，避开暗礁，驶过 20 道航标即可抵港。

`vite.config.mjs` 和游戏命令共用 `scripts/projects.mjs`，将 `@renderer` 静态解析到唯一实现，并在生产构建阶段校验游戏入口、跨游戏依赖、渲染器和 LayaAir 文件数量。`web/` 下的适配器可通过 `game-framework-lite/web/canvas-view`、`game-framework-lite/web/pixi`、`game-framework-lite/web/laya` 独立导入。需要其他 IDE 或原生工具链时，只需为它增加宿主工程，复用纯逻辑模块，不复制游戏。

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

- `headless`：无浏览器通关验证，参数为整数种子。默认 2026 经过 27 次跳跃、第 371 帧跃门，7 关、0 复活。`npm run headless:tide` 验证旧游戏，默认收集 20 封信，在第 1,360 帧抵港。
- `verify`：严格类型检查、Node 测试、构建 ESM 库和两个内置示例的六个独立网页，随后运行 `verify:mini` 和 `verify:game`。原生游戏入口及依赖单独使用无 DOM、无 Node 类型的配置检查。
- `verify:game`：创建临时项目，检查开发服务、渲染器覆盖、项目类型、玩法测试、三份独立构建和 HTTP 预览资源，然后关闭服务并清理临时项目与产物。此项不检查浏览器实际绘制效果。
- `build`：生成 `dist/lib` 核心、`dist/web` 和 `dist/mini` 适配器及类型声明。构建后可通过本地包名 `game-framework-lite`、`game-framework-lite/web`、`game-framework-lite/mini/host` 和 `game-framework-lite/mini/services` 导入。
- `build:demo`：构建 `dist/demo`，执行 `npm run preview` 通过 HTTP 预览；部署只需该目录。不要直接双击 HTML 加载 ES 模块。
- `size`：Vite 内存生产构建，分别统计原始字节和逐文件 gzip 之和。每个示例都包含所用框架代码、HTML、CSS、所有 JS 分块及所需引擎文件。LayaAir 使用官方原始库，未二次压缩源码。不要把独立核心大小重复加到示例上；这不是平台首包或设备内存指标。

在任一预览 URL 后加 `?bench=1`，例如 `http://127.0.0.1:4180/pixi/?bench=1`。保持页面在前台。每个宿主帧推进 4 个逻辑帧，前 20 个宿主帧预热，随后统计 `requestAnimationFrame` 间隔的 P95（毫秒）。从 `#surface` 的 `data-benchmark` 读取结果。《跃龙门》应为 `ok: true`，三端结局、帧数、跳数和落点应与 CLI 一致；旧游戏检查得分、耐久和进度。P95 受浏览器和显示器刷新率限制，不代表 GPU 绘制耗时或极限吞吐量。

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
- `await manager.acquireGroup(scope, keys, (loaded, total, key) => …)` 按键去重并行加载，进度按完成顺序报告，成功返回按输入顺序排列的 `ReadonlyMap`。加载失败、进度回调抛错或作用域提前退出时，整组释放自己的引用，不影响其他使用者。取消不会强制中止底层请求；无人使用的迟到结果由管理器销毁。
- `StateMachine` 仅允许状态表中列出的动作。`Panels` 按父面板管理子面板，关闭父级时连带解绑子级。`tween` 使用传入的逻辑调度器，示例的暂停面板使用独立 UI 时钟，不影响回放。
- `Vector2`、`Rect`、`Circle` 为普通结构类型。`intersects` 以左上为矩形原点，要求尺寸和半径非负，边界接触也算相交。
- `new Entities<T>(scope)` 创建一组归属明确的实体。`spawn(data)` 返回带有独立作用域的句柄；`remove()` 或父级退出都会清理。遍历时删除立即生效，新增实体从下一次遍历开始参与。
- `new Camera2D(width, height, "up")` 支持向上的世界坐标；默认 `"down"`。`follow` 以指定比例移动中心，`project` / `unproject` 在世界和屏幕逻辑坐标间转换。镜头只能上升是游戏规则，不是框架限制。
- `saveSlot` 通过 `StoragePort` 读写 JSON，解码器负责检查数据。`web/platform.ts` 提供浏览器存储、实现 `AudioPort` 的合成音和页面退出处理。`web/controls.ts` 按声明创建按钮，调用 `update` 同步可见性、文案和禁用状态，退出时 `dispose`。

### 时间与回放

`FixedStep.advance` 接收秒，默认固定 60 Hz，每次最多追赶 8 帧，超出部分丢弃。`Scheduler.after/every` 使用正整数逻辑帧，先于控制器更新。暂停时停止推进游戏，恢复前重置累积时间。

`InputTape` 每个逻辑帧记录一次不可变输入（含空帧），`playback` 按原顺序读取。重放时重建初始状态，使用相同的规则版本、种子、时间步长和输入，不读取系统时间、平台随机数或渲染帧率。它不是跨版本或跨物理引擎的一致性保证。

### 图集、帧动画和粒子

```ts
import { defineAtlas, frameClip, particleTrack } from "./src/index.ts";

const { frames } = defineAtlas(64, 32, { a: [0, 0, 32, 32], b: [32, 0, 32, 32] });
const swim = frameClip([frames.a, frames.b], 3, "loop");
const splash = particleTrack({
  count: 12, seed: 42, lifetime: 30, mode: "burst",
  initialize: (_, random) => ({ vx: random() * 6 - 3, vy: -4, gravity: 0.3 }),
});
const region = swim.at(5);      // 第 5 个逻辑帧取 frames.b
const sparks = splash.sample(5); // 距触发时刻 5 帧的局部坐标
```

- `defineAtlas` 只定义源图像素矩形 `[x, y, width, height]`，检查越界并冻结区域，不负责加载图片。WebGL 线性采样时建议在相邻帧间留透明边距。`frameClip` 支持 `once`（停在末帧）、`loop`、`pingpong`（端点不重复）。
- `particleTrack` 按种子初始化固定数量的粒子。`burst` 同时出发，`progress === 1` 时隐藏；`stream` 错开相位循环。速度以像素/帧计，角速度以弧度/帧计。`sample` 复用数组和粒子对象，保存快照需复制数据。
- 两者都按非负整数帧直接采样，可跳帧、倒退。《跃龙门》飞行和失败画面使用逻辑帧，过关闪光以最近一次过关为起点；待机和通关循环动画使用宿主提供的时间，不写入录像。

### 更换宿主

先看 `examples/tide/headless.ts` 的最小驱动，再对照 `pilot.ts` 如何处理航道指令。`paint.ts` 只在启动时用离屏 Canvas 生成独立插画，`scene.ts` 将当前模型同步到固定精灵槽位。Canvas 后端逐帧绘制；PixiJS 和 LayaAir 各自创建并复用原生精灵和纹理，不上传整帧截图。DOM 负责共享 HUD。

扩展新的 Web 后端时，实现 `web/sprites.ts` 的 `Backend.mount`，提供 `resize`、`present`、`dispose`，在 `scripts/projects.mjs` 的 `adapters` 里登记入口，检查构建和基准结果。精灵中心为原点、位置为逻辑像素、旋转为顺时针弧度。创建后保持顺序、源图和目标尺寸不变，可更新位置、显隐、旋转、`opacity`（默认 1）和 `region`（默认整图）。复用图集中的区域对象，便于 PixiJS 和 LayaAir 按源图与区域缓存子纹理。LayaAir 上传画布时需声明 sRGB 和预乘透明度，避免半透明光晕过曝。

原有 `attachCanvas` 仍可用于自行绘制；`attachSurface` 则统一管理指针、可见性和逐帧驱动。

本版本不包含完整刚体引擎、音频混音器或小游戏平台 SDK。
