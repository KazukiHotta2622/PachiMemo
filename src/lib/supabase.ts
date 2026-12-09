import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_ANON_KEY

/** .env が設定されているか（未設定なら画面で案内を出す） */
export const isConfigured = Boolean(url && key)

// ブラウザに置くのは公開用のキーだけ。読み書きの権限はDB側のRLSで制御する
export const supabase = createClient(url ?? 'http://localhost:54321', key ?? 'not-configured', {
  auth: { persistSession: true, autoRefreshToken: true },
})
