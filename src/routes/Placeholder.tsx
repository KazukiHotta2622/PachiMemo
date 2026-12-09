import { Link } from 'react-router-dom'

/** 段階2以降で作る画面の仮置き */
export function Placeholder({ title }: { title: string }) {
  return (
    <>
      <header className="bar">
        <Link to="/" className="ib">‹ 戻る</Link>
        <h1>{title}</h1>
      </header>
      <main className="page">
        <p className="muted center">この画面は次の段階で作ります。</p>
      </main>
    </>
  )
}
