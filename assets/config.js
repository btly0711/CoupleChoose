/* ============================================================
   问卷配置
   ------------------------------------------------------------
   本地预览时不用改这里：没填数据库地址时，会自动进入「演示模式」，
   提交只会保存在当前浏览器，方便先改 UI。

   准备正式收集答卷时，二选一：

   A. Supabase（推荐，真正的数据库）
      1. 看 supabase/schema.sql，在 Supabase SQL Editor 里建表；
      2. 把 Project URL 和 publishable key（旧项目：anon public）填到下面。
      ⚠️ 只填 publishable / anon public key，绝对不要把 secret / service_role key 写进前端。

   B. 自建 Webhook（Cloudflare Worker / Vercel / 自己的后端）
      把接收 JSON 的地址填到 webhook.url。
   ============================================================ */

window.SURVEY_CONFIG = {
  // auto：有 Supabase 配置就用 Supabase，有 Webhook 就用 Webhook，都没有就演示模式
  // supabase / webhook / demo：强制指定
  backend: 'auto',

  version: '1.0.0',

  supabase: {
    url: 'https://zixtradtphtdpllpfhln.supabase.co', // Project URL，不要带 /rest/v1/
    anonKey: 'sb_publishable_GmOWN1VrvaSb0h40WbApQg_tntNKhve', // publishable key（可公开）
    table: 'survey_responses'
  },

  webhook: {
    // 接收 POST JSON，返回 2xx 即视为成功
    url: ''
  },

  // 演示模式下模拟网络请求的毫秒数
  demoDelayMs: 650
};
