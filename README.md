# 五点伴侣 · 问卷

一个纯静态的伴侣选择问卷，直接部署到 GitHub Pages 即可使用。

- 五类基础设定（家境 / 体质 / 相貌 / 智力 / 性格）每类必须且只能选一个；
- 25 条特性词条自由勾选；
- 侧栏（桌面右侧 / 移动端底部）实时结算「可用点数」和「已选词条」；
- 点数透支时提交会被拦截，只弹提示，不发请求；
- 提交成功后自动刷新页面、清空作答，降低重复提交的概率；
- 内置 Supabase 数据库提交、可选的 Webhook 提交，以及本地演示模式。

> **第一次接触 Supabase？** 直接看 [SETUP.md](SETUP.md)，里面有从建项目、建表到填配置的零基础步骤。

---

## 1. 本地预览

在项目根目录运行：

```bash
python -m http.server 8000
```

Windows 如果 `python` 不可用，可以试：

```powershell
py -m http.server 8000
```

然后打开 <http://localhost:8000>。

> 没填数据库配置时，页面会进入**演示模式**：可以完整体验选择、点数、超支拦截、提交和刷新，但提交只写入当前浏览器的 `localStorage`，不会进入数据库。
> 演示模式下页面顶部和提交按钮下方都有明确提示。

---

## 2. 文件结构

```text
.
├── index.html              # 页面结构
├── assets/
│   ├── styles.css          # 视觉样式（响应式）
│   ├── data.js             # 题目、点数、说明文案
│   ├── config.js           # 数据库配置（Supabase / Webhook）
│   ├── app.js              # 计分、校验、提交、弹窗
│   ├── favicon.svg         # 站点图标
│   └── images/
│       ├── trait-*.svg     # 25 张 192×256 特性小卡
│       └── ATTRIBUTION.md  # 配图来源说明
├── tools/
│   └── build_trait_cards.py # 重新生成特性小卡
├── supabase/
│   └── schema.sql          # Supabase 建表 + RLS 策略
├── .nojekyll               # 让 GitHub Pages 原样发布静态文件
├── SETUP.md                # 零基础 Supabase 连接指南
└── README.md
```

没有构建步骤，不需要 `npm install`。

---

## 3. 部署到 GitHub Pages

1. 新建一个 GitHub 仓库，把本项目所有文件放在**仓库根目录**（保持 `index.html` 在根目录）。
2. 推送到 `main` 分支。
3. 打开仓库 **Settings → Pages**。
4. **Build and deployment → Source** 选择 `Deploy from a branch`。
5. Branch 选 `main`，目录选 `/ (root)`，保存。
6. 等一两分钟，访问：
   - 普通仓库：`https://<你的用户名>.github.io/<仓库名>/`
   - 用户主页仓库（`<用户名>.github.io`）：`https://<你的用户名>.github.io/`

所有资源都使用相对路径，所以部署在子路径下也能正常加载。

---

## 4. 接数据库（推荐：Supabase）

Supabase 免费套餐提供 Postgres 数据库和可直接从浏览器调用的 REST API，适合 GitHub Pages 这类纯静态站点。

### 4.1 建项目

1. 注册/登录 <https://supabase.com>，新建项目。
2. 等数据库初始化完成。

### 4.2 建表

打开左侧 **SQL Editor**，把 [`supabase/schema.sql`](supabase/schema.sql) 整段粘贴进去运行。

运行成功后会创建 `public.survey_responses` 表，并设置：

- 开启 RLS（行级安全）；
- 匿名用户只能 `INSERT`，不能读取、修改、删除别人的答卷；
- `points_remaining >= 0` 的数据库层校验，防止绕过前端写入超支数据。

最后一条查询首次建表时应返回 `current_responses = 0`。

### 4.3 拿 API 配置

打开 **Project Settings → API**：

- 复制 **Project URL**，例如 `https://abcdefghijk.supabase.co`
- 复制 **publishable key**（`sb_publishable_...`）；老项目里这个位置叫 **anon public**

> `publishable` / `anon public` key 本来就是给浏览器用的公开 key，可以放在前端。
> **绝对不要**把 `secret` / `service_role` key 写进 `assets/config.js` 或任何前端文件。

### 4.4 填写配置

打开 [`assets/config.js`](assets/config.js)：

```js
window.SURVEY_CONFIG = {
  backend: 'auto',
  version: '1.0.0',

  supabase: {
    url: 'https://abcdefghijk.supabase.co',
    anonKey: '你的 publishable key（或旧版 anon public key）',
    table: 'survey_responses'
  },

  webhook: {
    url: ''
  },

  demoDelayMs: 650
};
```

保存后刷新页面：

- 顶部「演示模式」提示应该消失；
- 提交按钮下方的提示会变成「提交成功后页面会刷新并清空作答」；
- 填一份、提交，去 Supabase **Table Editor → survey_responses** 检查是否有新行。

### 4.5 查看和导出答卷

在 Supabase SQL Editor 里：

```sql
select
  created_at,
  points_remaining,
  trait_names,
  summary
from public.survey_responses
order by created_at desc;
```

也可以直接使用 Table Editor 的导出 CSV 功能。

> Supabase 免费项目如果长时间没有请求，可能会自动暂停。正式收集前先去控制台把项目唤醒，或升级套餐。

---

## 5. 接自建 Webhook（可选）

如果你更想用自己的后端、Cloudflare Worker、Vercel Function 或 Google Apps Script：

```js
window.SURVEY_CONFIG = {
  backend: 'webhook',
  webhook: {
    url: 'https://你的域名/api/survey'
  }
};
```

要求：

1. 接收 `POST`，`Content-Type: application/json`；
2. 允许来自你的 GitHub Pages 域名的 CORS 请求；
3. 写入成功返回任意 `2xx` 状态码；
4. 请求体就是下面「数据结构」里的 JSON。

最小 CORS 响应头：

```http
Access-Control-Allow-Origin: *
Access-Control-Allow-Headers: content-type
Access-Control-Allow-Methods: POST, OPTIONS
```

> 如果 Webhook 需要鉴权，不要把长期密钥写在前端；更好的做法是在后端做来源校验、限流或一次性 token。

---

## 6. 提交的数据结构

每次提交的 JSON 形如：

```json
{
  "id": "d024fd89-140a-4acc-ada7-44913578283a",
  "client_created_at": "2026-11-26T09:26:44.783Z",
  "form_version": "1.0.0",
  "points_budget": 5,
  "points_remaining": 25,
  "points_spent": 5,
  "points_gained": 25,
  "base_answers": {
    "family": { "group": "家境", "key": "debt", "label": "负债", "cost": 5 },
    "fitness": { "group": "体质", "key": "sickly", "label": "病弱", "cost": 5 },
    "looks": { "group": "相貌", "key": "deformed", "label": "畸形", "cost": 5 },
    "intellect": { "group": "智力", "key": "below", "label": "低于平均", "cost": 5 },
    "character": { "group": "性格", "key": "abusive", "label": "家暴者", "cost": 5 }
  },
  "trait_answers": [
    { "key": "chef", "label": "大厨", "cost": -5 }
  ],
  "trait_names": "大厨",
  "summary": "【基础】家境：负债（+5） / ...\n【特性】大厨（-5）\n【点数】预算 5 + 返还 25 − 消耗 5 = 剩余 25",
  "user_agent": "Mozilla/5.0 ...",
  "referrer": "https://..."
}
```

Supabase 表字段与之一一对应，另外：

- `created_at` 由数据库自动生成（服务端时间）；
- `client_created_at` 是填写者浏览器时间；
- `id` 是客户端生成的 UUID，作为主键。

如果不想收集浏览器信息，可以从 `assets/app.js` 的 `buildPayload()` 中删掉 `user_agent` / `referrer`，并把 SQL 表里的对应列删掉。

---

## 7. 计分规则

- 起始预算：`5` 点；
- 词条点数为正 → 返还点数；
- 词条点数为负 → 消耗点数；
- 可用点数 = `5 + 所有返还点数 − 所有消耗点数`；
- 可用点数 `< 0` 即为超支，提交被拦截；
- 可用点数 `= 0` 仍然可以提交。

侧栏的「已用」显示的是 `消耗 / 总容量`，其中总容量会随着返还点数增加：

```text
预算 5 + 返还 8 − 消耗 10 = 剩余 3
已用 10 / 13
```

---

## 8. 修改题目和点数

只需要改 [`assets/data.js`](assets/data.js)：

```js
window.SURVEY_DATA = {
  budget: 5,
  baseGroups: [
    {
      key: 'family',
      index: '01',
      label: '家境',
      tagline: '经济出身',
      options: [
        { key: 'debt', name: '负债', cost: 5, desc: '负债 300 万，生活费 0。' }
        // ...
      ]
    }
    // ...
  ],
  traits: [
    { key: 'chef', name: '大厨', cost: -5, desc: 'ta 做的饭永远能让你有家的感觉！' }
    // ...
  ]
};
```

注意：

- 每个基础类别的 `options` 至少要有 2 个，页面会按 5 列（移动端 2 列）自适应；
- `traits` 的 `key` 必须唯一；
- 每个特性会按 `key` 自动读取 `assets/images/trait-<key>.svg`；新增特性时复制一张图并改名即可，也可以在 trait 上写 `image: '...'` 指定别的路径。图片缺失时会自动隐藏，不会破版；
- `budget` 同时驱动页面标题、侧栏、校验和后端字段，不需要改别的地方；
- 当前版本固定 5 个基础类别（`baseGroups`），新增/删除类别需要同步确认 `base_answers` 结构和校验文案。

特性小卡是 192×256 的 SVG，图标来自 [Lucide](https://lucide.dev/)（ISC License），是符号插画而不是真人肖像。相关说明在 [`assets/images/ATTRIBUTION.md`](assets/images/ATTRIBUTION.md)；要换成 AI 人物图，直接替换同名 SVG/PNG 文件即可。

---

## 9. 防重复提交说明

当前实现：

1. 提交成功后等待约 2 秒，自动 `location.reload()`，作答状态全部清空；
2. 在 `localStorage` 写入一条回执，刷新后顶部提示「本机已提交过」，并显示时间和提交编号；
3. 回执保留 24 小时，但**不会硬性阻止**再次填写（方便同一台设备帮别人代填）。

这能防止「误触提交后马上再点一次」和「刷新后保留答案重复交」，但**不是身份级防重**。
如果需要严格的一人一份，需要再加：

- 登录 / 邮箱验证 / 学号验证；
- 或一次性邀请码；
- 或后端按用户 ID / 设备指纹做唯一约束。

不建议只靠前端或 `localStorage` 做硬性防重，因为这些都可以被绕过。

---

## 10. 已知取舍

- 特性词条里的「残疾 → 体质按上半身计算」「厌食症 → 体质视为病弱」「舞萌痴 → 半年后体质 +1 阶」「coser → 化妆相貌 +1 阶」目前作为**词条备注**展示，不会自动改写基础项或点数。如果需要在数据里体现「有效属性」，可以在 `app.js` 的 `buildPayload()` 里增加计算字段。
- 「性别错乱」备注了「双性恋者不允许选择这一项」，但问卷本身没有性取向题，所以目前靠填写者自觉，没有强制校验。如果要做硬约束，需要先加一道性取向问题。
- 演示模式只写 `localStorage`，不会写数据库。正式收集前务必确认顶部演示提示已经消失。
- 页面不主动收集姓名、手机号等身份信息；但会记录提交时间、浏览器 UA 和来源页 `referrer`。
- 公开的 GitHub Pages 页面任何人都能打开并提交。若需要限制人群，请使用不可猜测的链接、邀请码或后端校验，而不是仅依赖页面地址保密。

---

## 11. 常见问题

**提交时报 `HTTP 401 / 403`**

- 检查 `assets/config.js` 的 `url` 和 `anonKey` 是否填对；
- 确认 `supabase/schema.sql` 已完整执行（RLS 策略和 `grant insert`）；
- 确认没有把 `service_role` key 当成 `anonKey`。

**提交时报 `HTTP 404`**

- 表名不对，或项目 URL 写错；
- 确认表名是 `survey_responses`。

**页面一直显示「演示模式」**

- `assets/config.js` 里的 `supabase.url` 或 `anonKey` 为空；
- 或者 `backend` 被设成了 `demo`；
- 改完后强制刷新浏览器缓存。

**提交后没有刷新**

- 只有提交成功后才会刷新；
- 如果弹出「提交没有成功」，页面会保留你的选择，方便重试；
- 若浏览器拦截了 `location.reload()`，点成功弹窗里的「立即刷新」。
