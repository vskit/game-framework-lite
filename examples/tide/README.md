# 潮汐信使 · Web 示例

[返回框架首页](../../README.md) · [Web 后端说明](../../web/README.md)

这份示例展示如何让同一套玩法既能在 Node.js 里回放，也能在三个 Web 后端运行。页面入口是本目录下的 [index.html](index.html)。

## 运行

在仓库根目录安装依赖后执行 `npm run dev`（默认 Canvas 2D），或选择一个后端：

```sh
npm run game -- dev tide canvas
npm run game -- dev tide pixi
npm run game -- dev tide laya
```

点击「开始航行」。点按航道或用左右方向键换道，收集信件、避开暗礁，通过 20 道航标抵港。空格暂停或继续。结算后可重玩、回放或切换航线。

## 阅读顺序

1. [model.ts](model.ts) 定义航道、得分、碰撞和抵港条件。先看 [headless.ts](headless.ts)，了解如何不创建页面就重放一局。
2. [route.ts](route.ts) 生成示范输入，[pilot.ts](pilot.ts) 处理玩家操作、固定步长、暂停和回放。
3. [paint.ts](paint.ts) 在启动时绘制贴图；[scene.ts](scene.ts) 把玩法状态映射到固定精灵；[main.ts](main.ts) 负责页面、输入和渲染器的生命周期。

## 验证与发布

- `npm run --silent game -- accept tide`：用 [固定输入](game.spec.json) 验证不换道导致沉船和 13 次换道满分抵港。[验收驱动](acceptance.ts) 直接复用正式航程，不调用自动选路。
- `npm run headless`：默认种子 2026，收集 20 封信，在第 1360 帧抵港。输出 `replay: 'matched'` 表示录像重放结果与原局一致。
- `npm run build:all`：分别构建到 `dist/tide-demo/`、`dist/tide-pixi/`、`dist/tide-laya/`。用 `npm run preview` 预览默认 Canvas 版、`npm run game -- preview tide pixi` 预览 PixiJS 版，或用 `npm run preview:all` 访问相应子目录。
- 在示例 URL 后加 `?bench=1` 并保持页面在前台。读取 `#surface` 的 `data-benchmark`，`matched: true` 表示该后端运行的结果与预期一致。
