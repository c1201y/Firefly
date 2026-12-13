---
title: '在 Cloudflare Workers + D1 上部署 Twikoo 评论系统'
published: 2026-12-13
description: '记录一次完整的评论系统接入：Twikoo 2.0.20 云函数部署于 Cloudflare Workers，数据存储使用 D1，自定义域名 comment.hellocy.xyz，前端接入 Astro 博客。'
tags:
  - Twikoo
  - Cloudflare
  - 评论系统
  - 部署
category: 教程
draft: false
slug: twikoo-cloudflare-d1-deploy
---

## 一、需求与选型

本站使用 Astro 框架与 Firefly 主题搭建，此前未启用评论功能，配置项 `commentConfig.type` 的取值为 `none`。启用评论系统需要解决两个问题：评论数据的存储位置，以及云函数的运行位置。

Firefly 内置支持五类评论系统：Twikoo、Waline、Giscus、Artalk 与 Disqus。其中 Giscus 依赖 GitHub Discussions，要求访问者持有 GitHub 账号；Disqus 面向境外用户，国内访问质量不稳定；Waline 与 Artalk 需要独立部署服务端，并配套数据库。Twikoo 的部署形态最为灵活，官方提供多种适配器，其中 Cloudflare Workers 适配器可直接使用 D1 作为数据库，无需引入第三方数据库服务。

因此本次方案确定为：

| 组件 | 选择 |
|---|---|
| 云函数 | Twikoo 2.0.20，Cloudflare Workers 适配器 |
| 数据库 | Cloudflare D1 |
| 访问域名 | `comment.hellocy.xyz`（与主站同属一个 Cloudflare 账户） |
| 前端 | Firefly 主题内置 Twikoo 组件 |

该方案的优势在于：数据库与云函数处于同一平台，无需开通额外服务；域名已托管于 Cloudflare，自定义域名可自动签发证书；免费额度足以支撑个人博客的评论量。需要注意的是，`*.workers.dev` 默认域名在中国大陆存在解析污染，因此必须绑定自定义域名。

## 二、构建云函数

Twikoo 2.0 采用 monorepo 结构，Cloudflare 适配器位于 `packages/server-cloudflare`。官方文档要求构建环境为 Node.js 26 与 pnpm，并在适配器目录执行递归构建。

### 1. 获取源码

从官方仓库拉取与前端版本一致的 tag：

```bash
curl -L https://codeload.github.com/twikoojs/twikoo/tar.gz/refs/tags/2.0.20 | tar -xz
```

### 2. 安装依赖

```bash
pnpm install --frozen-lockfile --ignore-scripts
```

此处有两个细节需要说明。

第一，仓库的 `package.json` 声明 `engines.node >= 26`，版本低于该要求时构建可能失败。若宿主环境版本不足，可单独下载对应平台的 Node.js 26 发行包，通过 `PATH` 指向该目录执行构建，无需改动系统环境。

第二，pnpm 在执行 run 脚本前会进行依赖完整性检查，触发 `mongodb-memory-server` 的 postinstall 脚本。D1 模式并不需要 MongoDB，可通过参数关闭该行为：

```bash
pnpm --config.verify-deps-before-run=false -r \
  --filter '@twikoojs/cloudflare...' run build
```

### 3. 注入版本号

Twikoo 的发布包版本号由 CI 从 Release tag 注入，源码内恒为 `0.0.0`。为保证前端与云函数版本一致，构建前需执行官方脚本：

```bash
node scripts/release-set-version.mjs 2.0.20
```

构建完成后，适配器产物位于 `packages/server-cloudflare/dist/`，入口文件为 `dist/index.js`。

## 三、部署到 Cloudflare

### 1. 创建 D1 数据库

```bash
wrangler d1 create hellocy-twikoo
```

命令返回 `database_id`，需写入 `wrangler.toml` 的绑定配置。

### 2. 编写部署配置

```toml
name = "hellocy-twikoo"
main = "source/packages/server-cloudflare/dist/index.js"
compatibility_date = "2026-09-01"
compatibility_flags = ["nodejs_compat"]
workers_dev = false
preview_urls = false
routes = [{ pattern = "comment.hellocy.xyz", custom_domain = true }]

[[d1_databases]]
binding = "DB"
database_name = "hellocy-twikoo"
database_id = "<database_id>"
```

`nodejs_compat` 为必需项，适配器依赖 Node.js 内置模块；`custom_domain = true` 表示由 Cloudflare 自动创建 DNS 记录并签发证书。

### 3. 校验体积与绑定

部署前建议先执行空运行，确认打包体积与绑定关系：

```bash
wrangler deploy --dry-run
```

实测结果为总上传体积 9691 KiB，gzip 后 1512 KiB，处于 Workers 免费套餐的限制之内。

### 4. 部署

```bash
wrangler deploy
```

部署完成后访问自定义域名，返回如下 JSON 即表示云函数运行正常：

```json
{"code":100,"message":"Twikoo 云函数运行正常...","version":"2.0.20"}
```

首次请求会触发适配器内置的建表逻辑，D1 中自动生成 `comment`、`config`、`counter` 三张表。

## 四、接入博客前端

### 1. 配置地址

Firefly 的评论配置位于 `src/config/commentConfig.ts`。为避免将服务地址硬编码在源码中，本次改为从构建环境变量读取，并提供默认值：

```ts
const twikooUrl =
	import.meta.env?.PUBLIC_TWIKOO_ENV_ID?.trim() ?? "https://comment.hellocy.xyz";

export const commentConfig: CommentConfig = {
	type: twikooUrl ? "twikoo" : "none",
	twikoo: {
		envId: twikooUrl,
		lang: "zh-CN",
		visitorCount: true,
		jsUrl: "https://cdn.jsdelivr.net/npm/twikoo@2.0.20/dist/twikoo.min.js",
		cssUrl: "/assets/css/twikoo-custom.css",
	},
};
```

该写法有两个作用：构建时可覆盖地址；当环境变量显式设为空字符串时，评论组件自动停用，便于在调试其他功能时排除干扰。

### 2. 统一版本号

`jsUrl` 指向的前端版本必须与云函数一致。官方文档强调，两者版本不一致可能引发兼容性问题，且 CDN 引用应锁定具体版本，避免上游发布不兼容更新时影响线上。

## 五、验证

部署完成后按以下顺序验证：

1. **云函数可用性**：请求根路径，确认返回 `code: 100` 与版本号。
2. **数据库建表**：执行 `wrangler d1 execute hellocy-twikoo --remote --command "SELECT name FROM sqlite_master WHERE type='table'"`，确认三张表存在。
3. **跨域配置**：以博客域名为 `Origin` 发起预检请求，确认响应头 `Access-Control-Allow-Origin` 与 `Access-Control-Allow-Methods` 正确。
4. **前端注入**：构建站点后检查产物 HTML，确认文章页、留言板与友链页均包含评论容器与云函数地址。
5. **适配器测试**：在适配器目录执行 `vitest run test/database/d1.test.ts test/main.test.ts`，本次共 42 项测试通过，覆盖 D1 读写、HTML 消毒、IP 属地记录与后台任务派发。

## 六、运维要点

**管理员口令**：首次使用时，在评论区右上角的齿轮图标中设置管理员口令。该口令决定评论审核与配置权限，应妥善保存。

**数据备份**：评论数据保存在 D1 中，可通过以下命令导出：

```bash
wrangler d1 export hellocy-twikoo --remote --output backup.sql
```

**邮件通知**：Cloudflare Workers 无法建立 SMTP 会话，邮件通知仅支持 HTTP 通道，需在 Twikoo 管理面板中将发信服务设为 SendGrid、MailChannels 或 Resend 之一，并填写对应 API Key。

**版本升级**：升级时需同时更新云函数与前端 `jsUrl` 版本号，保持两者一致。

## 七、小结

本次部署的核心取舍是“减少外部依赖”：数据库与云函数统一托管于 Cloudflare，域名复用现有托管，构建与部署全程通过命令行完成，可重复执行。整个方案不涉及第三方数据库服务，也不需要维护服务器，适合个人博客的评论规模。

评论系统的价值不在于功能多少，而在于它是否稳定、是否可控。数据存储在自己的账户内、地址由自己的域名承载，这两点决定了后续迁移与备份的主动权。
