// 类型检查仅依赖通用的 Backend 接口。运行时由 Vite 按构建目标替换别名。
declare module "@renderer" {
  import type { Backend } from "game-framework-lite/web/sprites";
  export const backend: Backend;
}
