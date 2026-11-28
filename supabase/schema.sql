-- ============================================================
-- 五点伴侣 · Supabase 表结构
-- ------------------------------------------------------------
-- 用法：
--   1. 新建 Supabase 项目；
--   2. 打开左侧 SQL Editor；
--   3. 整段粘贴运行；
--   4. 到 Project Settings → API 复制 Project URL 与 publishable key
--      （旧项目为 anon public key），填进 assets/config.js。
--
-- 安全模型：
--   * anon key 本来就是公开的，可以放在 GitHub Pages 前端；
--   * RLS 只允许 INSERT，不允许匿名 SELECT / UPDATE / DELETE；
--   * 你在 Supabase 控制台（service_role）可以正常查看和导出全部数据。
--   * 千万不要把 service_role key 写进前端。
-- ============================================================

create table if not exists public.survey_responses (
  id                uuid primary key,
  created_at        timestamptz not null default now(),
  client_created_at timestamptz,
  form_version      text,
  points_budget     integer not null,
  points_remaining  integer not null,
  points_spent      integer not null,
  points_gained     integer not null,
  base_answers      jsonb not null,
  trait_answers     jsonb not null,
  trait_names       text,
  summary           text not null,
  user_agent        text,
  referrer          text,
  constraint survey_points_remaining_nonnegative check (points_remaining >= 0)
);

comment on table public.survey_responses is '五点伴侣问卷作答';

create index if not exists survey_responses_created_at_idx
  on public.survey_responses (created_at desc);

-- 开启行级安全
alter table public.survey_responses enable row level security;

-- 允许匿名/登录用户写入，但禁止读取别人的答卷
drop policy if exists "survey_public_insert" on public.survey_responses;
create policy "survey_public_insert"
  on public.survey_responses
  for insert
  to anon, authenticated
  with check (true);

-- 默认权限收紧：匿名端只能 INSERT
revoke all on table public.survey_responses from anon, authenticated;
grant insert on table public.survey_responses to anon, authenticated;

-- 如果你以后做了一个需要登录的统计页面，可以再放开只读：
-- drop policy if exists "survey_authenticated_read" on public.survey_responses;
-- create policy "survey_authenticated_read"
--   on public.survey_responses
--   for select
--   to authenticated
--   using (true);
-- grant select on table public.survey_responses to authenticated;

-- 自检：表建好后应返回 0
select count(*) as current_responses from public.survey_responses;
