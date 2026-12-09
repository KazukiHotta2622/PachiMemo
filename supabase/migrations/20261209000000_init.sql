-- PachiMemo 初期テーブル（docs/design.md 3章）
-- Supabaseのダッシュボード → SQL Editor に貼り付けて実行する

-- 店舗
create table public.stores (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users on delete cascade,
  name       text not null,
  lend       int  not null default 46 check (lend > 0),   -- 1,000円あたりの貸出枚数
  created_at timestamptz not null default now(),
  unique (user_id, name)
);

-- 機種とテンプレート
create table public.machines (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users on delete cascade,
  name       text not null,
  maker      text,
  model      text,                                         -- 型式
  template   jsonb not null,                               -- { "cols": [...] }
  source     text not null default 'base' check (source in ('base', 'copy', 'ai')),
  unadjusted boolean not null default false,               -- AI生成・未調整
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 実践（1台を打ち始めてからやめるまで）
create table public.sessions (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid() references auth.users on delete cascade,
  machine_id   uuid references public.machines on delete set null,
  machine_name text not null,                              -- 機種を消しても一覧に名前を残す
  store_name   text not null,
  played_on    date not null default current_date,
  lend         int  not null check (lend > 0),
  tactic       text,                                       -- 立ち回り
  payout       int  check (payout >= 0),                   -- 回収枚数
  diff         int,                                        -- 差枚（終了時に計算）
  finished     boolean not null default false,
  created_at   timestamptz not null default now()
);

-- 記録表の行
create table public.session_rows (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users on delete cascade,
  session_id  uuid not null references public.sessions on delete cascade,
  seq         int  not null,                               -- 並び順
  cells       jsonb not null default '{}',                 -- { "g": "312", "ev": "CZ", "inv": "230" }
  results     jsonb not null default '{}',                 -- { "ev": "成功" }
  screen_game int,                                         -- 画面上のG数（任意）
  recorded_at timestamptz not null default now()
);

-- AI作成の履歴（1日の回数上限と費用の確認用）
create table public.ai_generations (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid() references auth.users on delete cascade,
  machine_name text not null,
  used_urls    boolean not null,
  ok           boolean not null,
  created_at   timestamptz not null default now()
);

-- よく使う検索のためのインデックス
create index sessions_user_played_idx on public.sessions (user_id, played_on desc);
create index session_rows_session_idx on public.session_rows (session_id, seq);
create index ai_generations_user_created_idx on public.ai_generations (user_id, created_at desc);

-- machines.updated_at を自動で更新する
create function public.touch_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger machines_touch before update on public.machines
  for each row execute function public.touch_updated_at();

-- 行レベルセキュリティ：自分の行だけ読み書きできる
alter table public.stores         enable row level security;
alter table public.machines       enable row level security;
alter table public.sessions       enable row level security;
alter table public.session_rows   enable row level security;
alter table public.ai_generations enable row level security;

create policy "own rows" on public.stores
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own rows" on public.machines
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own rows" on public.sessions
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own rows" on public.session_rows
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());
-- AI作成の履歴は読むだけ（書き込みはEdge Functionがサーバー側の権限で行う）
create policy "read own rows" on public.ai_generations
  for select using (user_id = auth.uid());
