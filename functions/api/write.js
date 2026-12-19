/*
 * 写作后台 API —— 兼容 Cloudflare Pages Functions 与 EdgeOne Pages Functions
 * 路由：/api/write
 *
 * 流程：前端用登录密码换取签名会话令牌（只传一次密码）→ 之后发布只带令牌。
 * 密码与 GitHub Token 都只在服务端环境变量里，不下发浏览器；浏览器只存签名令牌。
 *
 * 需要的环境变量（在托管平台控制台配置）：
 *   GITHUB_TOKEN    必填，GitHub PAT（仅授予本仓库 Contents 读写）
 *   WRITE_PASSWORD  必填，后台登录密码
 *   SESSION_SECRET  强烈建议填，一串随机字符串，用于签名令牌；留空则用 WRITE_PASSWORD 派生
 *   GITHUB_REPO     可选，默认 c1201y/Firefly
 *   GITHUB_BRANCH   可选，默认 master
 *   TZ_OFFSET       可选，时区偏移小时，默认 8（Asia/Shanghai）
 *   SESSION_TTL_H   可选，登录有效期小时，默认 168（7 天）
 */

const DEFAULT_REPO = "c1201y/Firefly";
const DEFAULT_BRANCH = "master";
const MAX_CONTENT = 200000;
const DEFAULT_TTL_HOURS = 168;

// 读取环境变量：Pages 用 context.env，部分 EdgeOne 环境会注入为全局变量，两者都兼容
function readEnv(env, key) {
  if (env && typeof env[key] === "string" && env[key].trim()) return env[key].trim();
  const g = typeof globalThis !== "undefined" ? globalThis[key] : undefined;
  if (typeof g === "string" && g.trim()) return g.trim();
  return "";
}

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}

// ---------- 会话令牌（HMAC-SHA256 签名，Web Crypto，两家平台通用） ----------

const encoder = new TextEncoder();
const decoder = new TextDecoder();

function toB64url(bytes) {
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function fromB64url(str) {
  let s = String(str).replace(/-/g, "+").replace(/_/g, "/");
  while (s.length % 4) s += "=";
  const binary = atob(s);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

async function importHmacKey(secret) {
  return crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"],
  );
}

async function signData(secret, data) {
  const key = await importHmacKey(secret);
  const sig = await crypto.subtle.sign("HMAC", key, encoder.encode(data));
  return toB64url(new Uint8Array(sig));
}

function safeEqual(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

// 令牌形如 <base64url(payload)>.<base64url(sig)>；payload 含 exp（秒）与版本号
async function issueToken(secret, ttlHours) {
  const now = Math.floor(Date.now() / 1000);
  const payload = { v: 1, iat: now, exp: now + Math.max(1, ttlHours) * 3600 };
  const body = toB64url(encoder.encode(JSON.stringify(payload)));
  const sig = await signData(secret, body);
  return { token: body + "." + sig, exp: payload.exp };
}

async function verifyToken(secret, token) {
  try {
    if (typeof token !== "string") return { ok: false, reason: "缺少令牌" };
    const dot = token.indexOf(".");
    if (dot < 1) return { ok: false, reason: "令牌格式错误" };
    const body = token.slice(0, dot);
    const sig = token.slice(dot + 1);
    const expect = await signData(secret, body);
    if (!safeEqual(sig, expect)) return { ok: false, reason: "令牌签名无效" };
    const payload = JSON.parse(decoder.decode(fromB64url(body)));
    if (!payload || payload.v !== 1 || typeof payload.exp !== "number") {
      return { ok: false, reason: "令牌内容无效" };
    }
    if (payload.exp <= Math.floor(Date.now() / 1000)) return { ok: false, reason: "登录已过期" };
    return { ok: true, exp: payload.exp };
  } catch (e) {
    return { ok: false, reason: "令牌校验失败" };
  }
}

// ---------- 内容生成 ----------

// 用 formatToParts 稳定地拿到本地时间，避免 toISOString 的 UTC 偏差
function localTimestamp(offsetHours) {
  const now = new Date(Date.now() + offsetHours * 3600 * 1000);
  const iso = now.toISOString(); // 已按偏移平移
  return {
    date: iso.slice(0, 10),
    time: iso.slice(11, 19),
    stamp: iso.slice(0, 10).replace(/-/g, "") + "-" + iso.slice(11, 19).replace(/:/g, ""),
    short: iso.slice(11, 19).replace(/:/g, ""),
  };
}

// YAML 字符串安全化：统一双引号包裹并转义
function yamlStr(value) {
  const s = String(value == null ? "" : value)
    .replace(/\\/g, "\\\\")
    .replace(/"/g, '\\"')
    .replace(/\r?\n/g, " ");
  return `"${s}"`;
}

function parseTags(raw) {
  if (!raw) return [];
  return String(raw)
    .split(/[,，、]/)
    .map((t) => t.trim())
    .filter(Boolean)
    .slice(0, 20);
}

function sanitizeSlug(raw) {
  return String(raw || "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 80);
}

// 标题里的 ASCII 单词可作为默认 slug，中文则回退到时间戳
function slugFromTitle(title, stamp) {
  const ascii = String(title || "")
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
  if (ascii.length >= 3) return ascii.slice(0, 60);
  return "post-" + stamp;
}

function encodePath(path) {
  return path.split("/").map(encodeURIComponent).join("/");
}

// UTF-8 正确转 base64（中文不乱码），分块避免大文本栈溢出
function toBase64(str) {
  const bytes = new TextEncoder().encode(str);
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

async function githubRequest(url, token, options) {
  const res = await fetch(url, {
    ...options,
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      "User-Agent": "firefly-write-backend",
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
  });
  let body = {};
  try {
    body = await res.json();
  } catch (e) {
    /* 忽略非 JSON 响应 */
  }
  return { ok: res.ok, status: res.status, body };
}

// 若目标文件已存在，在名字后追加短时间戳，避免覆盖
async function ensureUnique(baseUrl, token, branch, dir, name, ext) {
  let candidate = name;
  for (let i = 0; i < 5; i++) {
    const path = `${dir}/${candidate}${ext}`;
    const check = await githubRequest(
      `${baseUrl}/contents/${encodePath(path)}?ref=${encodeURIComponent(branch)}`,
      token,
      { method: "GET" },
    );
    if (check.status === 404) return { path, name: candidate };
    if (!check.ok) throw new Error("检查文件重名失败：" + (check.body.message || check.status));
    candidate = `${name}-${Date.now().toString(36).slice(-4)}`;
  }
  throw new Error("无法生成唯一文件名，请稍后重试");
}

function buildPostFrontmatter(data, t) {
  const tags = parseTags(data.tags);
  let fm = "---\n";
  fm += `title: ${yamlStr(data.title)}\n`;
  fm += `published: ${t.date} ${t.time}\n`;
  fm += `description: ${yamlStr(data.description || "")}\n`;
  fm += `image: ${yamlStr(data.image || "")}\n`;
  if (tags.length) {
    fm += "tags:\n";
    tags.forEach((tag) => { fm += `  - ${yamlStr(tag)}\n`; });
  } else {
    fm += "tags: []\n";
  }
  fm += `category: ${data.category ? yamlStr(data.category) : '""'}\n`;
  fm += "draft: false\n";
  fm += "lang: \"\"\n";
  fm += `slug: ${yamlStr(data.slug || "")}\n`;
  fm += "---\n\n";
  return fm;
}

function buildDynamicFrontmatter(data, t) {
  let fm = "---\n";
  fm += `published: ${t.date} ${t.time}\n`;
  if (data.pinned) fm += "pinned: true\n";
  if (data.location) fm += `location: ${yamlStr(data.location)}\n`;
  fm += "---\n\n";
  return fm;
}

// ---------- 入口 ----------

export async function onRequest(context) {
  if (context.request.method === "OPTIONS") {
    return new Response(null, {
      status: 204,
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "POST, OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type",
      },
    });
  }
  if (context.request.method !== "POST") {
    return json({ error: "仅支持 POST 请求" }, 405);
  }

  const env = context.env || {};
  const ghToken = readEnv(env, "GITHUB_TOKEN");
  const passwordEnv = readEnv(env, "WRITE_PASSWORD");
  // SESSION_SECRET 留空时从密码派生，保证改密码即让旧令牌全部失效
  const sessionSecret = readEnv(env, "SESSION_SECRET") || ("firefly-session::" + passwordEnv);
  const repo = readEnv(env, "GITHUB_REPO") || DEFAULT_REPO;
  const branch = readEnv(env, "GITHUB_BRANCH") || DEFAULT_BRANCH;
  const offsetRaw = readEnv(env, "TZ_OFFSET");
  const offsetHours = offsetRaw ? Number(offsetRaw) : 8;
  const ttlRaw = readEnv(env, "SESSION_TTL_H");
  const ttlHours = ttlRaw && Number(ttlRaw) > 0 ? Number(ttlRaw) : DEFAULT_TTL_HOURS;

  if (!passwordEnv) {
    return json({ error: "服务端未配置 WRITE_PASSWORD" }, 500);
  }

  let payload;
  try {
    payload = await context.request.json();
  } catch (e) {
    return json({ error: "请求格式错误" }, 400);
  }

  const action = payload.action || "write";

  // ---- 登录：校验密码，签发令牌 ----
  if (action === "login") {
    if (!safeEqual(String(payload.password || ""), passwordEnv)) {
      return json({ error: "登录密码错误" }, 401);
    }
    const { token, exp } = await issueToken(sessionSecret, ttlHours);
    return json({ ok: true, token, exp });
  }

  // ---- 校验登录态 ----
  if (action === "check") {
    const v = await verifyToken(sessionSecret, payload.token);
    return v.ok
      ? json({ ok: true, exp: v.exp })
      : json({ error: v.reason, expired: true }, 401);
  }

  // ---- 上传图片：base64 → 仓库 public 目录，返回可访问 URL ----
  if (action === "upload") {
    if (!ghToken) {
      return json({ error: "服务端未配置 GITHUB_TOKEN" }, 500);
    }
    const v = await verifyToken(sessionSecret, payload.token);
    if (!v.ok) return json({ error: v.reason, expired: true }, 401);

    const mimeMap = {
      "image/png": "png",
      "image/jpeg": "jpg",
      "image/jpg": "jpg",
      "image/gif": "gif",
      "image/webp": "webp",
    };
    const mime = String(payload.mime || "").toLowerCase();
    const ext = mimeMap[mime];
    if (!ext) return json({ error: "仅支持 PNG / JPG / GIF / WebP 图片" }, 400);

    // 前端传纯 base64（不含 data: 前缀）；解码校验合法性与实际大小
    let data = String(payload.data || "").trim().replace(/\s/g, "");
    data = data.replace(/^data:[^,]+,/, "");
    if (!data || !/^[A-Za-z0-9+/]+={0,2}$/.test(data)) {
      return json({ error: "图片数据格式错误" }, 400);
    }
    let bytes;
    try {
      bytes = fromB64url(data);
    } catch (e) {
      return json({ error: "图片数据无法解析" }, 400);
    }
    const MAX_IMG = 5 * 1024 * 1024; // 5MB
    if (bytes.length > MAX_IMG) {
      return json({ error: "图片过大（上限 5MB）" }, 400);
    }
    if (bytes.length === 0) return json({ error: "图片为空" }, 400);

    const t = localTimestamp(Number.isFinite(offsetHours) ? offsetHours : 8);
    const ym = t.date.slice(0, 7);
    const rand = Math.random().toString(36).slice(2, 8);
    const fileName = `${t.stamp}-${rand}.${ext}`;
    const filePath = `public/assets/uploads/${ym}/${fileName}`;
    const baseUrl = `https://api.github.com/repos/${repo}`;

    const result = await githubRequest(
      `${baseUrl}/contents/${encodePath(filePath)}`,
      ghToken,
      {
        method: "PUT",
        body: JSON.stringify({
          message: `upload: image ${fileName}`,
          content: data,
          branch,
        }),
      }
    );

    if (!result.ok) {
      let err = result.body && result.body.message
        ? result.body.message
        : "GitHub 返回 " + result.status;
      if (result.status === 401 || result.status === 403) err = "GitHub Token 无效或权限不足：" + err;
      return json({ error: err }, 502);
    }
    // 返回站点内相对路径；部署后可由 /assets/uploads/... 直接访问
    return json({
      ok: true,
      url: `/assets/uploads/${ym}/${fileName}`,
      path: filePath,
    });
  }

  // ---- 发布内容：先验证令牌 ----
  if (action === "write") {
    if (!ghToken) {
      return json({ error: "服务端未配置 GITHUB_TOKEN" }, 500);
    }
    const v = await verifyToken(sessionSecret, payload.token);
    if (!v.ok) {
      return json({ error: v.reason, expired: true }, 401);
    }

    const mode = payload.mode;
    const content = String(payload.content || "").trim();
    if (!content) return json({ error: "内容不能为空" }, 400);
    if (content.length > MAX_CONTENT) {
      return json({ error: "内容过长（上限 " + MAX_CONTENT + " 字）" }, 400);
    }

    const t = localTimestamp(Number.isFinite(offsetHours) ? offsetHours : 8);
    const baseUrl = `https://api.github.com/repos/${repo}`;
    let filePath, fileContent, commitMessage;

    try {
      if (mode === "post") {
        const title = String(payload.title || "").trim();
        if (!title) return json({ error: "标题不能为空" }, 400);
        const customSlug = sanitizeSlug(payload.slug);
        const slug = customSlug || slugFromTitle(title, t.stamp);
        const chosen = await ensureUnique(baseUrl, ghToken, branch, "src/content/posts", slug, ".md");
        filePath = chosen.path;
        const fm = buildPostFrontmatter({ ...payload, title, slug: chosen.name }, t);
        fileContent = fm + content + "\n";
        commitMessage = `post: ${title}`;
      } else if (mode === "dynamic") {
        const chosen = await ensureUnique(
          baseUrl, ghToken, branch, "src/content/dynamic",
          `${t.date}-${t.short}`, ".md"
        );
        filePath = chosen.path;
        fileContent = buildDynamicFrontmatter(payload, t) + content + "\n";
        commitMessage = `dynamic: ${t.date} ${t.time}`;
      } else {
        return json({ error: "未知的内容类型" }, 400);
      }
    } catch (e) {
      return json({ error: e.message || "生成文件失败" }, 502);
    }

    const result = await githubRequest(
      `${baseUrl}/contents/${encodePath(filePath)}`,
      ghToken,
      {
        method: "PUT",
        body: JSON.stringify({
          message: commitMessage,
          content: toBase64(fileContent),
          branch,
        }),
      }
    );

    if (!result.ok) {
      let err = result.body && result.body.message
        ? result.body.message
        : "GitHub 返回 " + result.status;
      if (result.status === 401 || result.status === 403) err = "GitHub Token 无效或权限不足：" + err;
      return json({ error: err }, 502);
    }
    return json({ ok: true, path: filePath, commit: result.body.commit || null });
  }

  return json({ error: "未知的操作" }, 400);
}
