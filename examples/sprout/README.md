# 云芽跳跳 · Cloud Hop

[框架首页](../../README.md) · [Web 后端](../../web/README.md) · [玩法规格与验收用例](game.spec.json)

在仓库根目录运行 `npm run dev`。点击「开始跳跃」，按住右半屏或右方向键向第一座浮岛起跳，移到星星下方后松开。角色自动弹跳，起跳后的岛会散开。踩在中心可以摘星，越过屏幕左右边缘会从另一侧出现。目标是不断刷新最高纪录。

- 键盘：方向键或 `A` / `D` 移动，空格或 `Esc` 暂停和继续。
- 触屏或鼠标：按住画面左半边或右半边移动，可横向滑动换向，松开停止。切到后台自动暂停。
- 跌落后可重开或回放本局。重开会更换后续浮岛的排列，前两跳固定。最佳高度保存在本机，回放不写纪录。

## 代码入口

1. [model.ts](model.ts)：用脚底坐标判定落脚，按种子生成可达的浮岛，只保留有限数量的平台，不读取 DOM。
2. [session.ts](session.ts)：`FixedStep` 推进 60 Hz 逻辑，`InputTape` 只记录方向变化，`playback` 补齐空帧。自动演示使用与玩家相同的输入。
3. [scene.ts](scene.ts)：把向上的世界坐标转为屏幕坐标，复用精灵和粒子。封面、实玩、录像共用[原创 SVG 素材](art/)。
4. [main.ts](main.ts)：接入指针、键盘、音效、存档、页面生命周期和 `@renderer`。引擎不参与玩法判定。

## 验证和构建

- `npm run headless`：默认种子 2026，演示 24 跳，1,154 帧到达 248 米，收集 24 颗星，再以另一种帧率回放并比对结果。
- `npm run verify:examples`：用固定指令验证跌落和连续两次中心落脚。另见[跨种子与回放测试](../../tests/sprout.test.ts)。
- `npm run dev:pixi` 或 `npm run dev:laya`：切换后端。URL 加 `?bench=1` 并保持页面在前台可运行 24 跳基准；查看 `#surface` 的 `data-benchmark`，`matched: true` 表示与无画面结果一致。
- `npm run build:all`：构建到 `dist/examples/sprout/` 下的 `canvas/`、`pixi/`、`laya/`。`npm run preview` 默认预览 Canvas，也可运行 `npm run game -- preview sprout pixi`。部署时复制所选后端的完整目录。
