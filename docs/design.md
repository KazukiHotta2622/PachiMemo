# 実践メモアプリ（PachiMemo）設計書

最終更新：2026-12-09（v2.1。旧版のSwift/SwiftUI構成から全面改訂）

対応する要件定義書：`docs/requirements.md`（v2.1）

## 1. 全体構成

```
 iPhone（PWA） / PCブラウザ
        │  React + TypeScript
        │
        ├──(1) 記録の読み書き ─────────→ Supabase Database（PostgreSQL）
        │      supabase-js                 └ 行レベルセキュリティで自分の行だけ
        │
        ├──(2) ログイン ───────────────→ Supabase Auth
        │
        └──(3) AIで記録表を作成 ────────→ Supabase Edge Function「generate-template」
                                             │  APIキーはここだけに置く
                                             └→ Claude API（Haiku 5.5）
                                                  ├ 参考URLあり → Webフェッチ
                                                  └ 参考URLなし → Web検索（最大3回）
 GitHub ──push──→ Vercel（または Cloudflare Pages）が自動でビルド・公開
```

## 2. 技術選定

| 役割 | 採用 | 理由 | 検討した別案 |
|---|---|---|---|
| 画面 | React + TypeScript + Vite | Web系の実務で最も使われる組み合わせ。型でAIのJSONも検証しやすい | Vue（学習コストは低いが求人が少なめ） |
| PWA化 | vite-plugin-pwa | ホーム画面に追加でき、全画面で起動できる | 手書きのmanifest（手間が多い） |
| DB | Supabase（PostgreSQL） | SQLでテーブル設計できる。iPhoneとPCで同期できる。無料枠で足りる | Firebase（NoSQLで集計のSQLが書けない） |
| ログイン | Supabase Auth | DBの権限（RLS）と一体で使える | 自作（安全に作るのが難しい） |
| AIの呼び出し | Supabase Edge Functions | APIキーをブラウザに出さずに済む。DBと同じ場所で管理できる | Cloudflare Workers（サービスが1つ増える） |
| AI | Claude API（Haiku 5.5） | Web検索・Webフェッチを使える。1回約1〜9円 | Sonnet 5.5（精度は上だが約3倍の費用） |
| 公開 | Vercel | GitHub連携で自動公開。無料枠 | Cloudflare Pages |
| 入力チェック | zod | 型定義とチェックを1か所で書ける。サーバーとアプリで共有できる | 手書きのif文 |

### 無料枠の注意点
- Supabaseの無料プランは、1週間アクセスが少ないとプロジェクトが一時停止する。打たない期間が続いたら、ダッシュボードから再開する
- 無料プランには自動バックアップがないので、エクスポート（F8）で定期的に書き出す
- DBの容量は500MBまで。記録は文字だけなので十分

## 3. データベース設計

すべてのテーブルに `user_id` を持たせ、行レベルセキュリティ（RLS）で `user_id = auth.uid()` の行だけ読み書きできるようにする。

```sql
-- 店舗
create table stores (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users default auth.uid(),
  name       text not null,
  lend       int  not null default 46,          -- 1,000円あたりの貸出枚数
  created_at timestamptz not null default now(),
  unique (user_id, name)
);

-- 機種とテンプレート
create table machines (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users default auth.uid(),
  name        text not null,
  maker       text,
  model       text,                              -- 型式
  template    jsonb not null,                    -- { cols: [...] }（4章）
  source      text not null default 'base' check (source in ('base','copy','ai')),
  unadjusted  boolean not null default false,    -- AI生成・未調整
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- 実践（1台を打ち始めてからやめるまで）
create table sessions (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users default auth.uid(),
  machine_id uuid references machines on delete set null,
  machine_name text not null,                    -- 機種を消しても一覧に名前を残す
  store_name text not null,
  played_on  date not null default current_date,
  lend       int  not null,
  tactic     text,                               -- 立ち回り
  payout     int,                                -- 回収枚数
  diff       int,                                -- 差枚（終了時に計算）
  finished   boolean not null default false,
  created_at timestamptz not null default now()
);

-- 記録表の行
create table session_rows (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users default auth.uid(),
  session_id  uuid not null references sessions on delete cascade,
  seq         int  not null,                     -- 並び順
  cells       jsonb not null default '{}',       -- { "g": "312", "ev": "CZ", "inv": "230", ... }
  results     jsonb not null default '{}',       -- { "ev": "成功" }
  screen_game int,                               -- 画面上のG数（任意）
  recorded_at timestamptz not null default now()
);

-- AI作成の履歴（回数上限と費用の確認用）
create table ai_generations (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users default auth.uid(),
  machine_name text not null,
  used_urls   boolean not null,
  ok          boolean not null,
  created_at  timestamptz not null default now()
);

-- 例：RLS（全テーブルに同じ形で設定）
alter table sessions enable row level security;
create policy "own rows" on sessions
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());
```

### 設計の判断
- **列の値はjsonbで持つ**：列は機種ごとに自由に変わるので、行の値を固定の列にせず `cells` にまとめる（`values` はSQLの予約語なので避けた）。集計で使うキー（`ev` など）はSQLの `cells->>'ev'` で取り出せる
- **機種名を実践にもコピーする**：テンプレートを消したり名前を変えたりしても、過去の記録一覧の表示が崩れないようにする
- **差枚は終了時に保存する**：一覧の並び替え・合計を毎回計算しなくて済む。行を直したときは再計算する

### 集計の例
```sql
-- 機種ごとのCZ成功率
select s.machine_name,
       count(*) filter (where r.results->>'ev' = '成功')::float / count(*) as cz_rate
from session_rows r join sessions s on s.id = r.session_id
where r.cells->>'ev' in ('CZ','上位CZ') and r.results ? 'ev'
group by s.machine_name;

-- 月ごと・立ち回りごとの差枚
select date_trunc('month', played_on) as month, tactic, sum(diff)
from sessions where finished group by 1, 2 order by 1 desc;
```

## 4. テンプレートの型

アプリとEdge Functionで同じ定義（zod）を使う。

```ts
// src/lib/template.ts
import { z } from "zod";

export const ColType = z.enum(["game", "choice", "invest", "tags", "num", "text"]);

export const Option = z.object({
  label: z.string().min(1).max(20),
  ask: z.boolean().default(false),           // 成否を聞く
});

export const Column = z.object({
  key: z.string().regex(/^[a-z][a-z0-9_]*$/),
  name: z.string().min(1).max(12),
  type: ColType,
  opts: z.array(Option).max(30).optional(),
});

export const Template = z.object({
  cols: z.array(Column).min(1).max(10),
}).refine(t => t.cols.filter(c => c.type === "game").length <= 1, "G数の列は1つまで")
  .refine(t => t.cols.filter(c => c.type === "invest").length <= 1, "投資の列は1つまで")
  .refine(t => new Set(t.cols.map(c => c.key)).size === t.cols.length, "列のキーが重複しています");

export type Template = z.infer<typeof Template>;
```

## 5. AIによる記録表の作成（F17）

### 処理の流れ
1. アプリが `generate-template` に `{ name, urls[] }` を送る（ログイン中のトークン付き）
2. Edge Functionで確認する
   - ログインしているか
   - 今日の `ai_generations` が上限（10回）未満か
   - URLが `https://` で始まり、3つ以内か
3. Claude APIを呼ぶ
   - モデル：Haiku 5.5
   - 参考URLあり：Webフェッチツールだけを渡し、そのURLを読ませる
   - 参考URLなし：Web検索ツールを最大3回まで使わせる
   - 出力：4章のテンプレートの形のJSONだけを返させる
4. 返ってきたJSONを zod でチェックする。不正な列・選択肢は取り除き、取り除いた内容を一緒に返す
5. `ai_generations` に結果を記録する
6. アプリは結果をプレビューに出し、利用者が直して保存する（`source='ai'`, `unadjusted=true`）

### プロンプトの要点
- 基本のレイアウト（G数・イベント・投資・メモ）を土台にすること
- 作るのは、イベントの選択肢（CZ・上位CZ・ボーナス・AT名）、メモのタグ（終了画面・設定示唆など）、必要なら当選契機・獲得枚数の列
- 選択肢の名前は短く（ボタンに収まる長さ）、初めて見てもわかる言葉にすること（例：「100G区切り」ではなく「規定G数」）
- 同じ名前の別機種（初代と2など）が見つかったら、候補を返して利用者に選ばせること
- 機種情報の文章は返さず、テンプレートのJSONだけを返すこと

### 費用の管理
| 対策 | 内容 |
|---|---|
| モデル | Haiku 5.5（1回 約1〜9円） |
| 検索回数 | 最大3回。参考URLがあれば検索しない |
| 1日の回数 | 10回まで（`ai_generations` で数える） |
| 月の上限 | Claude Consoleで$5に設定 |

## 6. 画面とルーティング

| パス | 画面 |
|---|---|
| `/` | トップ（①遊戯する、ⓐ新しく作る、ⓑテンプレート、ⓒ記録） |
| `/play` | 機種一覧（遊戯） |
| `/sessions/:id` | 記録表（行の追加・編集シート、終了シート） |
| `/new` | 新しく作る（機種名・参考URL → AIで作成） |
| `/templates` | 機種一覧（テンプレート） |
| `/templates/:id` | テンプレート編集 |
| `/records` | 記録一覧（年・月・店舗・立ち回り、並び替え） |
| `/settings` | エクスポート、ログアウト |

### 保存の失敗への対応
- 行の追加で保存に失敗したら、シートを閉じずにエラーを表示し、「もう一度保存」を押せるようにする
- 取り消し（Undo）は直前の1操作を逆に実行する（追加なら削除、編集なら元の値に戻す）

## 7. フォルダ構成

```
pachimemo/
├─ docs/
│  ├─ requirements.md      要件定義書
│  ├─ design.md            設計書（このファイル）
│  └─ dev-log.md           開発ログ
├─ src/
│  ├─ main.tsx
│  ├─ routes/              画面（Top, Play, Session, New, Templates, TemplateEdit, Records, Settings）
│  ├─ components/          表、シート、ボタンなど
│  ├─ lib/
│  │  ├─ supabase.ts       クライアントの初期化
│  │  ├─ template.ts       テンプレートの型とチェック（zod）
│  │  ├─ calc.ts           差枚・成功率の計算
│  │  └─ export.ts         CSV・JSONの書き出し
│  └─ styles/
├─ supabase/
│  ├─ migrations/          テーブル作成・RLSのSQL
│  └─ functions/
│     └─ generate-template/index.ts
├─ public/                 アイコン、manifest
├─ .env.example            SupabaseのURLと公開キー（APIキーは置かない）
└─ README.md
```

## 8. 開発の順番

| 段階 | 内容 | 終わりの目安 |
|---|---|---|
| 1 | Vite＋React＋TSの雛形、Supabaseのテーブル作成、ログイン | ログインしてトップが出る |
| 2 | 機種一覧、記録表、行の追加・編集、終了 | ヴァルヴレイヴで1回分の実践を記録できる |
| 3 | 記録一覧（絞り込み・並び替え）、エクスポート | 過去の記録を探せて、CSVに書き出せる |
| 4 | テンプレート編集 | 列と選択肢を自由に変えられる |
| 5 | AIによる記録表の作成（Edge Function＋Claude API） | 機種名から記録表ができる |
| 6 | 統計、差枚グラフ | 機種ごとのCZ成功率が見られる |

## 9. 面接で話せる技術ポイント
- 自由記述のメモを、機種ごとに変えられる列（jsonb）として正規化したデータ設計
- 行レベルセキュリティでの権限設計と、APIキーをブラウザに出さない構成
- AIの出力を型（zod）でチェックし、人が確認してから取り込む設計
- 費用を見積もって、モデル選定・検索回数・回数上限で使いすぎを防いだこと
- 情報サイトの利用規約を確認し、スクレイパーを作らない方針にしたこと
- 試作を2回作り、手書きのレイアウトをもとに画面方式を変えた経緯
