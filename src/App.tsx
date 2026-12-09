import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { RequireAuth } from './auth/RequireAuth'
import { Login } from './routes/Login'
import { Top } from './routes/Top'
import { Placeholder } from './routes/Placeholder'

// 画面とURLの対応は docs/design.md の6章
export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/" element={<RequireAuth><Top /></RequireAuth>} />
        <Route path="/play" element={<RequireAuth><Placeholder title="機種を選ぶ" /></RequireAuth>} />
        <Route path="/sessions/:id" element={<RequireAuth><Placeholder title="記録表" /></RequireAuth>} />
        <Route path="/new" element={<RequireAuth><Placeholder title="新しく作る" /></RequireAuth>} />
        <Route path="/templates" element={<RequireAuth><Placeholder title="テンプレート" /></RequireAuth>} />
        <Route path="/templates/:id" element={<RequireAuth><Placeholder title="テンプレート編集" /></RequireAuth>} />
        <Route path="/records" element={<RequireAuth><Placeholder title="今までの記録" /></RequireAuth>} />
        <Route path="*" element={<Placeholder title="ページが見つかりません" />} />
      </Routes>
    </BrowserRouter>
  )
}
