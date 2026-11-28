# Supabase 零基础连接指南

这份指南假设你**没有数据库经验**，只注册了 Supabase、创建了 Organization，手里有一串 `sb_publishable_...` 的 key。

先给你一个结论：**现在只差两件事**——

1. 在 Supabase 里建一张表（把一段 SQL 粘贴运行一次）；
2. 找到你的 **Project URL**，填进 `assets/config.js`。

publishable key 我已经帮你填进 `assets/config.js` 了。它是设计上可以公开的 key，放在前端没问题。

---

## 0. 先确认：你有没有一个 Project？

Supabase 的结构是：

```text
Organization（组织）
└── Project（项目）      ← 数据库、API、key 都在项目里
    ├── Table Editor     ← 看数据
    ├── SQL Editor       ← 建表
    └── Project Settings ← Project URL 和 API key
```

打开 <https://supabase.com/dashboard>：

- 如果左边/首页能看到一个项目卡片，点进去，跳到第 2 步；
- 如果只有 Organization、没有项目，先做第 1 步。

> `sb_publishable_...` 是**项目级**的 key。如果你是在还没建项目时拿到的，建完项目后请到项目的 **Project Settings → API Keys** 再看一眼：如果那里显示的 key 和 `assets/config.js` 里的不一样，就用项目里显示的那一串替换。

---

## 1. 建一个 Project（如果还没有）

1. 打开 <https://supabase.com/dashboard>。
2. 点 **New project**。
3. Organization 选你刚建的那个。
4. Name 随便填，例如 `rp-survey`。
5. Database Password：点 **Generate a password**，然后**复制保存到记事本**（这个密码这个问卷用不到，但以后管理数据库要用，别丢）。
6. Region：国内访问建议选 **Southeast Asia (Singapore)** 或 **Northeast Asia (Tokyo)**，哪个延迟低选哪个。
7. 点 **Create new project**。
8. 等 1～3 分钟，直到项目显示 **Project is ready** / 可以进入项目主页。

---

## 2. 建表（最关键的一步）

这张表用来存每一份答卷。表结构和权限已经写好了，你只需要复制运行。

1. 进入你的 Project。
2. 看左侧边栏，找到 **SQL Editor**，点进去。
3. 点 **New query**（或 `+`）新建一个查询窗口。
4. 打开你电脑上的这个文件：

   ```text
   D:\dsProjects\rp\supabase\schema.sql
   ```

   用记事本 / VS Code 打开，**全选 → 复制**。
5. 把内容粘贴到 Supabase 的 SQL Editor 里。
6. 点 **Run**（或按 `Ctrl + Enter`）。
7. 成功的话，下方结果里会看到类似：

   ```text
   current_responses
   0
   ```

如果报错，先确认：

- 你是在**正确的项目**里运行的（左上角项目名）；
- 复制的是**完整**的 `schema.sql`，从第一行 `-- ===` 到最后一行 `select count(*) ...`；
- 没有把文件路径或中文说明一起复制进去。

---

## 3. 找到 Project URL

Project URL 不是 `https://supabase.com/dashboard/...` 这种控制台地址，而是类似：

```text
https://abcdefghijk.supabase.co
```

它通常在你的项目里两个地方能看到：

### 方法 A：Connect 按钮（最快）

1. 进入项目。
2. 看页面右上角，点 **Connect**。
3. 在弹出的窗口里找 **App Frameworks** / **Project URL**。
4. 复制 `https://xxxx.supabase.co` 这一串。

### 方法 B：Project Settings

1. 进入项目。
2. 点左下角/侧栏的 **Project Settings**（齿轮图标）。
3. 找 **API** 或 **Data API**。
4. 页面上有 **Project URL**，复制它。

> 如果你看到的 URL 里包含 `supabase.com/dashboard`，那是控制台地址，不是 Project URL，不能用。
>
> 只填到 `.supabase.co` 为止，**不要带 `/rest/v1/`**。程序会自己拼接 `/rest/v1/survey_responses`；如果误贴了 `/rest/v1/`，当前版本会自动帮你去掉，但还是建议按标准写法填。

---

## 4. 填进 `assets/config.js`

打开：

```text
D:\dsProjects\rp\assets\config.js
```

找到 `supabase` 这一段。现在应该是这样（key 已经帮你填好了）：

```js
supabase: {
  url: '',                    // 例如 https://abcdefghijk.supabase.co
  anonKey: 'sb_publishable_...',   // 已经帮你填好，不用动
  table: 'survey_responses'
},
```

把 `url: ''` 改成你的 Project URL，**保留引号和逗号**：

```js
supabase: {
  url: 'https://abcdefghijk.supabase.co',
  anonKey: 'sb_publishable_...',   // 已经帮你填好，不用动
  table: 'survey_responses'
},
```

保存文件。

> 如果你后来换了项目，或者项目 **API Keys** 页面显示的 publishable key 与 `assets/config.js` 里的不一致，就把 `anonKey` 换成项目里那一串。
> **不要**填 `sb_secret_...` 或 `service_role` key。

---

## 5. 本地测试

在项目根目录运行：

```powershell
cd D:\dsProjects\rp
python -m http.server 8000
```

浏览器打开 <http://localhost:8000>，然后：

1. 刷新页面；
2. 顶部应该**不再显示黄色演示提示**；
3. 随便选 5 个基础项，提交一次；
4. 看到「问卷已提交」；
5. 回 Supabase，点左侧 **Table Editor**，打开 `survey_responses`，应该能看到一行新数据。

如果提交成功但 Table Editor 里没有，说明你打开的是另一个项目的 Table Editor，检查左上角项目名。

---

## 6. 出问题看这里

| 页面现象 | 最可能的原因 | 怎么修 |
| --- | --- | --- |
| 顶部提示「数据库还差一步：Project URL」 | `url` 还是空的 | 按第 3、4 步填 Project URL，保存并刷新 |
| 顶部还显示「演示模式」 | 配置没保存成功 / 浏览器缓存 | 确认 `config.js` 里 url 和 key 都非空；强制刷新 `Ctrl + F5` |
| 提交时 `HTTP 404` | 表没建，或表名不是 `survey_responses` | 回第 2 步，在正确的项目里重新运行 `schema.sql` |
| 提交时 `HTTP 401 / 403` | key 用错，或 RLS/权限没建好 | 确认用的是项目的 publishable key（不是 secret）；重新完整运行 `schema.sql` |
| 提交时 `HTTP 400`，提到 `points_remaining` | 点数超支被数据库拦了 | 这是正常的保护；调整选择，让可用点数 ≥ 0 |
| 提交时提示「无法连接到数据库」/ `Failed to fetch` | Project URL 写错、项目被暂停、断网 | 检查 URL 是否以 `https://` 开头、以 `.supabase.co` 结尾；去 Supabase 控制台把项目唤醒 |
| 提交成功但 Table Editor 没数据 | 看错项目，或刷新太慢 | 确认左上角项目名，点 Table Editor 的刷新按钮 |

还是不行的话，把**提交时弹窗里的完整报错**（或浏览器 F12 → Console/Network 里的红色信息）发给我。

---

## 7. 看数据 / 导出

### 最简单：Table Editor

项目左侧 **Table Editor → survey_responses**，可以直接看每一行，右上角可以导出 CSV。

### 用 SQL 看

**SQL Editor** 里运行：

```sql
select
  created_at,
  points_remaining,
  trait_names,
  summary
from public.survey_responses
order by created_at desc;
```

每一行的 `summary` 是一段人类可读的作答摘要，最适合快速筛查。

---

## 8. 安全提醒

- `sb_publishable_...` 是公开 key，放在 GitHub Pages 前端没问题；
- 数据库已经设置了 RLS：匿名用户只能 **INSERT**，不能读取、修改、删除别人的答卷；
- **绝对不要**把 `sb_secret_...` 或 `service_role` key 放进 `config.js`；
- 你可以在 Supabase 控制台（或服务端）正常查看数据，因为控制台用的是高权限连接，不受 RLS 限制。
