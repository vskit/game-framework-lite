# 用玩法规格协作开发

[框架首页](../README.md) · [规格样例](../templates/web/game.spec.json) · [验收适配器](../templates/web/acceptance.ts) · [验收器实现](acceptance.ts)

这个工作流给开发者和 AI 一份共同的规则说明，并用固定输入检查实现。它在本机运行，不调用模型、不上传代码。**文字规则说明意图，只有写成检查点的行为会被自动验证。**

## 从需求到可重放用例

以下以仓库内项目为例，在框架根目录执行。已有项目不用重复创建。

```sh
npm run game -- create my-game
npm run --silent game -- brief my-game
npm run --silent game -- accept my-game
```

如果使用 [独立项目](../templates/standalone/README.md)，在游戏根目录直接运行 `npm run --silent brief`、`npm run --silent accept` 和 `npm run check`。规格和驱动协议相同，`brief` 返回 `{ spec }`，无需提供项目 ID。独立项目从 `game-framework-lite/acceptance` 导入类型，构建前固定执行验收。

1. `brief` 读取项目配置与 `game.spec.json`，返回游戏 ID、相对目录、默认渲染器和规格，不执行该游戏的 TypeScript。先确认现有规则、输入和用例，避免把示例或模板改成自己的游戏。
2. 用一句话写清规则变化，选一个固定种子和最短的输入序列。在 `cases` 中加入能区分旧行为和新行为的检查点。正常路径之外，覆盖边界、失败或重开中的至少一种。
3. 运行 `accept`，确认新用例因预期的原因失败。修改玩法后再跑，保留未变更规则的原有断言。不要通过动态计算预期、删除失败用例或关闭验收来消除差异。
4. `npm run game -- check my-game` 检查类型、单元测试与已启用的验收。`npm run game -- build my-game all` 只在检查通过后才开始构建三份 Web 包。最后用 `dev` 或 `preview` 人工验证布局、输入、音效和实际画面。

可直接给 AI 的任务示例（以未修改的新模板为起点）：

> 阅读 scripts/README.md 和 my-game 的 brief。只修改 games/my-game/。增加连续接星计数，漏接时清零，已有总分规则不变。先补一条能重现“接住、再接住、漏接”的固定输入用例，确认它在旧实现上失败。再修改模型、快照和 HUD。运行 accept 和 check，交付时列出输入、关键帧、验证结果和仍需手动检查的画面。

## 代码放在哪里

- `model.ts` 只处理状态和逻辑输入。用 [FixedStep、seededRandom 和 InputTape](../src/simulation.ts) 统一时间与随机性。复杂场景可以用 [Game](../src/game.ts) 切换世界，用 [Scope](../src/scope.ts) 解除订阅和资源引用。
- `scene.ts` 从模型读取数据，复用 [精灵结构](../web/sprites.ts)、[图集和帧动画](../src/animation.ts)、[粒子](../src/particles.ts)。不要由渲染帧数决定碰撞或得分；装饰特效使用单独的随机序列。
- `main.ts` 连接 [宿主输入](../web/canvas.ts)、`@renderer` 与 UI。通常只改本游戏，不复制 `src/` 或直接引用其他示例的代码。若确有跨游戏需求，再把通用部分提取到核心或对应宿主并补仓库测试。
- `acceptance.ts` 只适配输入和状态，不复制一套玩法。单元测试覆盖局部算法，验收用例覆盖玩家可观察的连续操作。两者都不能从运行时入口导入。

## 规格格式 v1

`game.spec.json` 与 `game.json` 同级。前者用于开发、后者用于项目配置。规格要求 `version: 1`、`title`、`goal`、`controls`、非空字符串数组 `rules` 和非空 `cases`。每个用例有唯一的 `name`、`tape` 和 `checkpoints`。下面是一条可放入模板 `cases` 的用例：

```json
{
  "name": "第一颗落地时位于中间航道",
  "tape": { "seed": 2026, "ticks": 72, "commands": [{ "tick": 0, "input": 1 }] },
  "checkpoints": [
    { "at": 0, "expect": { "running": false } },
    { "at": 71, "expect": { "caught": 0 } },
    { "at": 72, "expect": { "caught": 1, "dropped": 1 } }
  ]
}
```

- `seed` 是安全整数。`ticks` 是调用 `advance` 的总次数，**不一定等于模型内部计数**，例如等待输入和结算后可能不推进。每条用例最多 100000 帧、100000 条指令，整份规格最多 500000 帧。
- `commands` 按 `tick` 非递减排列，范围为 `0 ≤ tick < ticks`。同帧顺序保持不变，无输入的帧传入 `[]`。`input` 的具体类型和同帧限制由游戏校验。
- `at` 是已经完成的步数。`at: 0` 在首次输入之前；`tick: 71` 的指令会影响 `at: 72` 的结果。检查点严格递增，最后一个必须等于 `ticks`。
- `expect` 至少写一个快照字段，仅比较列出的字段，按名称精确匹配。值限字符串、布尔值、有限数字或 `null`。缺少字段和显式 `null` 不同。需要比较连续坐标时，先在快照中按明确单位取整，或用单元测试检查误差范围。

## 适配与报告

游戏导出 `driver: AcceptanceDriver<Input>`。`decode` 校验单条输入；`create(seed)` 创建独立一局，返回 `advance(inputs)`、`snapshot()`、`dispose()`。验收器复用框架的 `parseReplay` 和 `playback`，每个用例结束时释放当前局，即使断言不通过也继续运行其他用例。

`accept` 会执行项目本地代码，仅对可信项目运行。配合 `npm run --silent` 获取一行 JSON；适配器和模型不要向标准输出写日志。成功退出码为 0，失败为 1。检查 `ok`、`passed`、`total` 和 `cases`；用例失败时看首个不一致的 `at`、`field`、`expected`、`actual`，或 `error`。规格无法加载时，直接返回顶层 `error`。

**接入旧项目**：参考模板，在游戏目录新增 `game.spec.json` 和 `acceptance.ts`，按自己游戏实现驱动。先运行 `brief` 和 `accept`，再在 `game.json` 增加 `"acceptance": true`。未设置该开关的旧项目仍使用原有检查。开关启用后，删除规格或驱动会阻止构建。

**内置示例**：可直接执行 `npm run verify:examples` 或单独运行 `npm run --silent game -- accept dragon`、`npm run --silent game -- accept tide`。示例使用独立的仓库验证流程，`npm run verify` 会运行这些用例；不会扫描自建游戏目录。

## 框架稳定性回归

`npm run verify:stability` 可单独运行，无需下载引擎脚本。更改核心或宿主后先检查以下两项：

- [压力检查](stress.mjs)：`npm run stress` 预热 50 局后，用同一个 `Game` 连续进入 1,000 局，每局 120 帧。检查提前卸载、计时和事件次数、32,000 个实体与 2,000 份资源的释放、粒子数组及对象复用。耗时包含断言，不代表渲染帧率。强制 GC 后的堆差值受 JIT 和运行环境影响，只观察趋势，不作为内存泄漏结论。
- [包体检查](size.mjs)：`npm run size -- --check` 保留各入口全部导出，按构建后每个文件的 gzip 字节数求和。1.0 基线及上限分别为：核心 4,182 / 5,120，Web 时钟与输入 705 / 1,024，Canvas 精灵适配 404 / 640，原生宿主 1,253 / 2,048。超出上限会失败；先排查意外导入和重复代码，再决定是否调整预算。

基线使用 Node.js 24 和仓库锁文件。`npm run size` 还会构建三个完整示例产物，包含素材和选用的第三方引擎，因此只报告大小，不套用框架预算。对比时应使用相同的游戏和构建环境。
