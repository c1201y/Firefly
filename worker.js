/*
 * Cloudflare Workers 入口（Static Assets + API 同域）
 *
 * wrangler.jsonc 的 main 指向本文件，assets.binding = "ASSETS"。
 * - /api/write 交给 functions/api/write.js 的 onRequest 处理（登录、发布、图片上传）
 * - 其余请求交给静态资产
 *
 * 这样 Worker 有真正的脚本入口，Cloudflare 面板才会允许添加「运行时变量和密钥」，
 * 且后台 API 才能在 Workers 模式下生效。
 */
import { onRequest } from "./functions/api/write.js";

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.pathname === "/api/write" || url.pathname === "/api/write/") {
      return onRequest({ request, env, ctx });
    }
    return env.ASSETS.fetch(request);
  },
};
