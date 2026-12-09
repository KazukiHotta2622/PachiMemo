import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../auth/useAuth'

const MENU = [
  { to: '/play', no: '①', title: '遊戯する', sub: '機種を選んで記録を始める', primary: true },
  { to: '/new', no: 'ⓐ', title: '新しく作る', sub: '機種名からAIが記録表を作る' },
  { to: '/templates', no: 'ⓑ', title: 'テンプレート', sub: '機種ごとの記録表を見る・編集する' },
  { to: '/records', no: 'ⓒ', title: '今までの記録', sub: '差枚の一覧と絞り込み' },
]

export function Top() {
  const { session } = useAuth()
  return (
    <main className="page">
      <div className="hero">
        <img src="/icon.svg" alt="" className="logo" />
        <h1>PachiMemo</h1>
        <p className="muted">打ちながら、方眼に1行ずつ</p>
      </div>
      <nav className="menu">
        {MENU.map((m) => (
          <Link key={m.to} to={m.to} className={m.primary ? 'mb primary' : 'mb'}>
            <span className="no">{m.no}</span>
            <span>
              <b>{m.title}</b>
              <small>{m.sub}</small>
            </span>
          </Link>
        ))}
      </nav>
      <p className="center muted small">
        {session?.user.email}・
        <button className="link" onClick={() => supabase.auth.signOut()}>
          ログアウト
        </button>
      </p>
    </main>
  )
}
