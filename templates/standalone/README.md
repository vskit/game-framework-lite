# 独立 Web 小游戏

此目录可以单独移动、建 Git 仓库和构建。需要 Node.js 24 和 npm，不需要原框架仓库。

```sh
npm install
npm run dev
```

首次安装后，提交 `package-lock.json` 和 `vendor/` 中的框架压缩包。其他机器使用 `npm ci`。请勿只复制源码或删除 `vendor/`。

## 开发与验收

- `model.ts` 实现规则，`scene.ts` 同步画面，`main.ts` 连接输入和时钟，`index.html` 管理页面布局。
- `npm run --silent brief` 查看 `game.spec.json`。`npm run --silent accept` 通过 `acceptance.ts` 重放固定输入。
- `npm run check` 依次执行类型检查、单元测试和玩法验收。`npm run build` 通过检查后按 `game.json` 的默认后端发布，`npm run preview` 预览。

## 切换后端

`canvas` 不需要额外的引擎。`pixi` 需要安装 `npm install pixi.js@8.23.0`（创建时选择 `pixi` 则已声明）。首次使用 `laya` 时下载并校验两份引擎库，可设置 `LAYA_LIBS` 指向本地的 `laya.core.js` 和 `laya.webgl_2D.js` 所在目录。

```sh
npm run dev -- --mode canvas
npm run build -- --mode canvas
npm run preview -- --mode canvas
```

替换 `canvas` 为 `pixi` 或 `laya` 即可。每个后端独立输出至 `dist/<后端>/`，只部署选中的整个目录。升级框架时把新版 `.tgz` 放进 `vendor/`，执行 `npm install ./vendor/新文件名.tgz` 并重新验收。
