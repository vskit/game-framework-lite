# Web 适配层

[返回框架首页](../README.md) · [精灵与后端接口](sprites.ts) · [输入与帧时钟](canvas.ts)

## 选择渲染后端

创建项目后，入口从 `@renderer` 导入 `backend`。开发或构建时指定 `canvas`、`pixi`、`laya` 之一，Vite 只打包对应的实现。Canvas 2D 不需要额外渲染库；PixiJS 8 使用 WebGLRenderer；LayaAir 3.3 需要下方两份引擎脚本。

`vite.config.mjs` 和游戏命令共用 `scripts/projects.mjs`，将 `@renderer` 静态解析到唯一实现，并在生产构建阶段校验游戏入口、跨游戏依赖、渲染器和 LayaAir 文件数量。`web/` 下的适配器可通过 `game-framework-lite/web/canvas-view`、`game-framework-lite/web/pixi`、`game-framework-lite/web/laya` 独立导入。需要其他 IDE 或原生工具链时，只需为它增加宿主工程，复用纯逻辑模块，不复制游戏。

## LayaAir 首次构建和离线使用

`scripts/laya.mjs` 从 [官方 3.3 Web 示例](https://layaair.com/3.3/demo/) 下载 `laya.core.js`、`laya.webgl_2D.js`，校验 SHA-256 后缓存至 `.tools/laya33/`。不使用 npm 上的旧版 `layaair` 包。开发、构建、`verify` 和 `size` 涉及 LayaAir 时才需要这些库，生产页面没有外部 CDN 请求。

离线可提前将相同文件放到缓存目录，或用环境变量 `LAYA_LIBS` 指向包含两份文件的本地目录。指定目录时不会联网。若官方更新文件，校验失败会停止该目标，需核实兼容性后再更新哈希。外部项目可复用 `layaLibraries()` Vite 插件，或自己将校验过的文件复制进网页旁的 `laya-engine/`。部署前按引擎授权保留所需许可证及声明。

这是 Web 运行时接入，不是 LayaAir IDE 工程或微信、抖音原生发布包。LayaAir 使用独立同源 iframe 隔离其全局舞台、视口和事件，外层页面驱动唯一的玩法时钟。宿主需允许加载同源脚本及内嵌页面。

## 对接新的后端

扩展新的 Web 后端时，实现 `web/sprites.ts` 的 `Backend.mount`，提供 `resize`、`present`、`dispose`，在 `scripts/projects.mjs` 的 `adapters` 里登记入口，检查构建和基准结果。精灵中心为原点、位置为逻辑像素、旋转为顺时针弧度。创建后保持顺序、源图和目标尺寸不变，可更新位置、显隐、旋转、`opacity`（默认 1）和 `region`（默认整图）。复用图集中的区域对象，便于 PixiJS 和 LayaAir 按源图与区域缓存子纹理。LayaAir 上传画布时需声明 sRGB 和预乘透明度，避免半透明光晕过曝。

原有 `attachCanvas` 仍可用于自行绘制；`attachSurface` 则统一管理指针、可见性和逐帧驱动。

## 示例基准

两份内置示例都支持 `?bench=1`。在前台打开页面，每个宿主帧推进 4 个逻辑帧，预热 20 个宿主帧后统计 `requestAnimationFrame` 间隔的 P95（毫秒）。结果写在 `#surface` 的 `data-benchmark`。此指标受浏览器和显示器刷新率限制，不等于 GPU 绘制耗时。
