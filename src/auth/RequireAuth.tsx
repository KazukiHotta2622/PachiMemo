import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from './useAuth'

/** ログインしていなければログイン画面へ送る */
export function RequireAuth({ children }: { children: ReactNode }) {
  const { session, loading } = useAuth()
  const location = useLocation()
  if (loading) return <div className="center muted">読み込み中…</div>
  if (!session) return <Navigate to="/login" replace state={{ from: location.pathname }} />
  return children
}
