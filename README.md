# PachiMemo

パチスロの実践を、スプレッドシートのような方眼の記録表に、打ちながら1行ずつ記録するWebアプリ（PWA）です。
機種ごとに記録表の列を自由に作り変えられ、新しい機種の記録表はAI（Claude API）がたたき台を作ります。

- 要件定義書：[docs/requirements.md](docs/requirements.md)
- 設計書：[docs/design.md](docs/design.md)
- 開発ログ：[docs/dev-log.md](docs/dev-log.md)

## 技術構成

| 役割 | 使っているもの |
|---|---|
| 画面 | React + TypeScript + Vite（PWA：vite-plugin-pwa） |
| データ保存・ログイン | Supabase（PostgreSQL、Auth、行レベルセキュリティ） |
| AIによる記録表の作成 | Supabase Edge Functions + Claude API（予定） |
| 入力チェック | zod |
| 公開 | Vercel |

## 進み具合

| 段階 | 内容 | 状態 |
|---|---|---|
| 1 | 雛形、テーブル作成、ログイン | ✅ |
| 2 | 機種一覧、記録表、行の追加・編集、終了 | |
| 3 | 記録一覧、エクスポート | |
| 4 | テンプレート編集 | |
| 5 | AIによる記録表の作成 | |
| 6 | 統計、差枚グラフ | |

## 手元で動かす

### 1. Supabaseの準備
1. [Supabase](https://supabase.com/) で新しいプロジェクトを作る（Freeプラン）
2. SQL Editor で `supabase/migrations/` のSQLを、ファイル名の順にすべて実行する（テーブル作成 → 権限の付与）
3. Authentication → Sign In / Providers で Email が有効になっていることを確認する
4. Project Settings → API で、Project URL と公開用のキー（anon / publishable key）を控える

### 2. 環境変数
```sh
cp .env.example .env
# .env に Project URL と公開用のキーを入れる
```

### 3. 起動
```sh
npm install
npm run dev
```
ブラウザで表示されたURLを開き、「初めて使う」から自分のアカウントを作ります。

### 4. 自分専用にする
自分のアカウントを作ったら、Supabaseの Authentication の設定で **新規登録（Allow new users to sign up）をオフ** にします。これで他の人はアカウントを作れなくなります。

## 公開（Vercel）
1. Vercel で GitHub のこのリポジトリをインポートする
2. Environment Variables に `VITE_SUPABASE_URL` と `VITE_SUPABASE_ANON_KEY` を設定する
3. デプロイ後、Supabase の Authentication → URL Configuration の Site URL に Vercel のURLを入れる

iPhoneでは、SafariでURLを開いて「共有 → ホーム画面に追加」でアプリとして使えます。

## コマンド
| コマンド | 内容 |
|---|---|
| `npm run dev` | 開発用サーバーを起動 |
| `npm run build` | 型チェックと本番用ビルド |
| `npm run lint` | コードのチェック（oxlint） |
