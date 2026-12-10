-- ログインしたユーザー（authenticated）にテーブルの読み書きを許可する
-- 新しいSupabaseプロジェクトでは、作ったテーブルに自動で権限が付かないため明示する
-- どの行を読み書きできるかは、初期SQLのRLS（user_id = auth.uid()）で制限される
grant select, insert, update, delete
  on public.stores, public.machines, public.sessions, public.session_rows
  to authenticated;

-- AI作成の履歴は読むだけ（書き込みはEdge Functionがサーバー側の権限で行う）
grant select on public.ai_generations to authenticated;

-- ログインしていない利用者（anon）にはテーブルを一切触らせない
revoke all
  on public.stores, public.machines, public.sessions, public.session_rows, public.ai_generations
  from anon;
