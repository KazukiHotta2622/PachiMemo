import { useState, type FormEvent } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { supabase, isConfigured } from '../lib/supabase'
import { useAuth } from '../auth/useAuth'

type Mode = 'signin' | 'signup'

const toJapanese = (message: string) => {
  if (/invalid login credentials/i.test(message)) return 'メールアドレスかパスワードが違います'
  if (/already registered/i.test(message)) return 'このメールアドレスは登録済みです。ログインしてください'
  if (/password should be at least/i.test(message)) return 'パスワードは6文字以上にしてください'
  if (/email not confirmed/i.test(message)) return 'メールアドレスの確認が終わっていません。届いたメールのリンクを開いてください'
  if (/signups not allowed/i.test(message)) return '新規登録は停止しています'
  return message
}

export function Login() {
  const { session } = useAuth()
  const location = useLocation()
  const [mode, setMode] = useState<Mode>('signin')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const from = (location.state as { from?: string } | null)?.from ?? '/'
  if (session) return <Navigate to={from} replace />

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    setNotice('')
    const res =
      mode === 'signin'
        ? await supabase.auth.signInWithPassword({ email, password })
        : await supabase.auth.signUp({ email, password })
    setBusy(false)
    if (res.error) return setError(toJapanese(res.error.message))
    if (mode === 'signup' && !res.data.session) setNotice('確認メールを送りました。メールのリンクを開いてから、ログインしてください')
  }

  return (
    <main className="page narrow">
      <div className="hero">
        <img src="/icon.svg" alt="" className="logo" />
        <h1>PachiMemo</h1>
        <p className="muted">打ちながら、方眼に1行ずつ</p>
      </div>

      {!isConfigured && (
        <p className="alert">
          Supabaseの接続先が設定されていません。<code>.env.example</code> をコピーして <code>.env</code> を作り、URLとキーを入れてください。
        </p>
      )}

      <form className="form" onSubmit={submit}>
        <label>
          メールアドレス
          <input type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <label>
          パスワード
          <input
            type="password"
            autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
            minLength={6}
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </label>
        {error && <p className="alert" role="alert">{error}</p>}
        {notice && <p className="notice" role="status">{notice}</p>}
        <button className="primary" disabled={busy || !isConfigured}>
          {busy ? '送信中…' : mode === 'signin' ? 'ログイン' : 'アカウントを作る'}
        </button>
      </form>

      <p className="center">
        <button className="link" onClick={() => setMode(mode === 'signin' ? 'signup' : 'signin')}>
          {mode === 'signin' ? '初めて使う（アカウントを作る）' : 'ログインに戻る'}
        </button>
      </p>
    </main>
  )
}
