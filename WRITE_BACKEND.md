# 网页写作后台 · 配置说明

一个填表就能发文章/发动态的后台，不用开终端、不用碰 git。手机也能用。打开页面先登录，登录后才能写。

## 它由什么组成

| 文件 | 作用 | 访问地址 |
|---|---|---|
| `public/admin/index.html` | 写作页面（登录 + 文章/动态 + Markdown 工具栏 + 实时预览 + 字数统计 + 图片上传 + 多份草稿箱） | `https://你的域名/admin` |
| `functions/api/write.js` | 服务端函数：登录签发签名令牌、校验令牌后发布文章/动态、上传图片到仓库 public 目录 | `https://你的域名/api/write`（前端自动调用，不用手动访问） |
| `worker.js` + `wrangler.jsonc` | Cloudflare Workers 入口：把 `/api/write` 路由到上面的函数，其余走静态资产，并让面板允许配置变量和密钥 | Workers 部署用 |

### 页面功能一览

- **实时预览**：正文上方「编辑 / 预览」切换，预览支持标题、粗体斜体、链接、图片、列表、引用、代码块、分割线。
- **字数统计**：正文上方实时显示字数与预计阅读时间（400 字/分钟）。
- **图片上传**：工具栏「上传图片」按钮 → 选图后自动压缩（最长边 1600px）→ 上传 → 自动插入 `![图片](地址)`。图片存到仓库 `public/assets/uploads/年月/`，随站点一起部署，不依赖外部图床。单张上限 5MB。
- **多份草稿箱**：底部「草稿箱」可存多份草稿，随时载入/删除；正文另有自动保存防误关。
- **登录/令牌**：打开先登录，令牌带过期时间，可退出；细节见下文。

**安全设计**：
- GitHub Token 和登录密码都只存在服务端环境变量里，**不会**下发给网页。
- 登录时浏览器把密码传给服务端换一个**签名令牌**（HMAC-SHA256，带过期时间）；之后发布只带令牌，不再传密码。
- 浏览器存的是令牌不是密码；令牌被篡改或过期都通不过服务端校验。退出登录即清除令牌。

---

## 第一步：创建 GitHub Token（只需做一次）

1. 打开 <https://github.com/settings/personal-access-tokens/new>
2. 按下面填：
   - **Token name**：随便写，如 `博客写作后台`
   - **Expiration**：建议 `No expiration`（省得以后失效）；介意安全可设长一点如 1 年
   - **Resource owner**：选你自己（`c1201y`）
   - **Repository access**：选 `Only select repositories` → 勾选 **`Firefly`**
   - **Permissions** → `Repository permissions` → **`Contents`** → **`Read and write`**
3. 拉到底点 **Generate token**，**立刻复制**那串 `github_pat_...`（关掉页面就看不到了），暂存到记事本。

> 只需 `Contents: Read and write`，别的都不用开。

---

## 第二步：想两个密码

| 名称 | 作用 | 示例 |
|---|---|---|
| **登录密码** | 打开后台时输入的那个 | `firefly2026` |
| **SESSION_SECRET** | 签名令牌用的密钥，一串随机字符串，越乱越好 | `k3j9xP!2mQ8vLz` |

> SESSION_SECRET 建议填。不填也能用（会从登录密码派生），但填了更安全、且改登录密码不影响已登录会话。随便敲一长串字母数字符号即可，不用记。

---

## 第三步：配置环境变量（在你的托管平台）

> **当前站点部署在 Cloudflare Workers（Static Assets 模式）**，请按下面「Cloudflare Workers」一节操作。
> 如果面板提示「**不能将变量添加到只有静态资产的 Worker**」，说明 `wrangler.jsonc` 缺 `main` 入口或 `assets.binding`——本仓库已补好 `main: "./worker.js"` 和 `assets.binding: "ASSETS"`，重新部署一次该提示即消失，然后就能加变量了。

### 如果你用 Cloudflare Workers（当前部署方式）

1. 控制台 → **Workers & Pages** → 你的 Worker → **Settings** → **Variables and Secrets**
2. 点 **Add**，逐个添加（敏感项类型选 **Secret**）：

| 变量名 | 值 | 必填 | 说明 |
|---|---|---|---|
| `GITHUB_TOKEN` | `github_pat_...` | ✅ | 第一步的 Token，类型选 **Secret** |
| `WRITE_PASSWORD` | 登录密码 | ✅ | 类型选 **Secret** |
| `SESSION_SECRET` | 随机字符串 | 建议 | 令牌签名密钥，类型选 **Secret** |

3. 可选变量（不填用默认值）：

| 变量名 | 默认值 | 说明 |
|---|---|---|
| `GITHUB_REPO` | `c1201y/Firefly` | 提交到哪个仓库，格式 `拥有者/仓库名` |
| `GITHUB_BRANCH` | `master` | 提交到哪个分支 |
| `TZ_OFFSET` | `8` | 时区偏移（小时），中国为 8 |
| `SESSION_TTL_H` | `168` | 登录有效期（小时），默认 7 天 |

4. 保存后**重新部署**一次（环境变量改动需重新构建才生效）。
5. 注意：Workers 每次部署会按 `wrangler.jsonc` 重写绑定列表，但上面这些 **Secret 保存在面板里、不会被部署覆盖**，放心。

### 如果你用 Cloudflare Pages

1. 控制台 → 你的 Pages 项目 → **Settings** → **Environment variables**
2. 在 **Production** 下添加上表同样的 3 个变量（敏感项选 **Secret**），保存后重新部署。

### 如果你用 EdgeOne Pages

1. 控制台 → 你的项目 → **函数 / Functions** 或 **环境变量与密钥**
2. 添加同样的变量（敏感项类型选 **Secret**）。
3. 保存后重新部署。

> 两边变量名一样，代码通用，迁平台不用改代码。

---

## 第四步：确认 API 会被部署

- **Cloudflare Workers（当前）**：由根目录 `worker.js`（`wrangler.jsonc` 的 `main`）接管 `/api/write`，其余请求由 `assets.binding: "ASSETS"` 返回静态文件。这两个文件已就位，构建输出仍是 `dist`。
- **Cloudflare Pages**：构建输出 `dist`，Functions 目录是根目录的 `functions/`，默认自动识别。确认 **Functions directory** 指向 `functions`。
- **EdgeOne Pages**：同样识别根目录 `functions/`，一般无需设置。

部署后访问 `/api/write` 若返回 404，检查 Worker 的 `main` 是否指向 `worker.js`（Workers）或 Functions 目录是否被识别（Pages / EdgeOne）。

---

## 第五步：验证是否生效

1. 浏览器打开：

```
https://你的域名/api/write
```

返回 `{"error":"仅支持 POST 请求"}` → ✅ 函数已生效；返回 `404` → ❌ 回第四步检查。

2. 打开写作页：

```
https://你的域名/admin
```

先看到**登录界面** → 输入登录密码 → 点「登录」→ 进入写作界面即成功。

3. 写点东西点「发布」，显示「✓ 已发布，正在等待站点构建」，几秒后仓库 `src/content/posts/` 或 `src/content/dynamic/` 会多出 md 文件，触发构建更新博客。

---

## 日常使用

- **登录**：打开 `/admin` → 输入登录密码。勾选「记住登录」则用本机长期保存（按 `SESSION_TTL_H`，默认 7 天），不勾则关闭浏览器标签就失效。
- **写文章**：「写文章」标签 → 填标题/正文（分类、标签可选）→ 发布。
- **发动态**：「发动态」标签 → 写内容 →（可选填地点、置顶填 `yes`）→ 发布。
- **草稿**：输入时自动存到本机（防误关）；点「存草稿」可存入多份草稿箱，随时载入/删除。发布成功后自动清空当前正文。
- **图片**：工具栏「上传图片」选图即传，自动压缩并插入正文；也可在「封面图链接」里粘贴图片地址。
- **预览**：正文上方切到「预览」看排版效果，再切回「编辑」继续写。
- **退出**：右上角「退出登录」，清除本机登录态。

---

## 常见问题

**登录时报「登录密码错误」**
→ 输的不是 `WRITE_PASSWORD`。别和 GitHub Token、SESSION_SECRET 搞混。

**发布时报「Token 无效或权限不足」**
→ `GITHUB_TOKEN` 填错/失效，或第一步没给 `Contents: Read and write`。重新生成并确认权限。

**发布报 404 / repo not found**
→ 检查 `GITHUB_REPO` 是否为 `c1201y/Firefly`，以及 Token 的 owner 是否正确。

**登录后过一阵提示「登录已过期」**
→ 令牌到 `SESSION_TTL_H` 到期了，重新登录即可。想更久就把该环境变量调大并重新部署。

**文章/动态没出现在博客上**
→ 先看 GitHub 仓库是否提交成功；提交了但博客没更新，是站点自动构建没触发或还在排队，属部署侧问题（这次没动构建流程）。

**图片上传失败 / 报「GitHub Token 无效或权限不足」**
→ 图片是提交到仓库 `public/assets/uploads/` 的，同样需要 `GITHUB_TOKEN` 的 `Contents: Read and write` 权限。确认后重新部署。图片超过 5MB 会被拒，前端已自动压缩，一般够用。

**文章/动态里的图片不显示**
→ 图片随仓库部署，需等站点构建完成；构建前图片地址尚不可访问，属正常。

**中文乱码**
→ 不会。UTF-8 编码提交，已本地验证。

---

## 安全提醒

- 不要把 Token、登录密码、SESSION_SECRET 写进仓库任何文件（包括这篇文档），它们只在平台环境变量里。
- `/admin` 页面是公开的，任何人能打开登录页，但**没密码就进不去、也发不了**。
- 登录密码建议设复杂点。泄露了就改 `WRITE_PASSWORD` 环境变量并重新部署。
- 改了 `WRITE_PASSWORD` 或 `SESSION_SECRET`，所有人（含你自己）的登录态会立即失效，需重新登录——这是正常的，也是安全特性。
- GitHub Token 泄露就去 GitHub 设置页 revoke 后重新生成。
