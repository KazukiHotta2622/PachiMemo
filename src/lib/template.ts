import { z } from 'zod'

/** 列の種類：G数／選択／投資／タグ／数値／文字 */
export const ColType = z.enum(['game', 'choice', 'invest', 'tags', 'num', 'text'])

/** 選択肢。ask が true なら、選んだときに成功／失敗を聞く */
export const Option = z.object({
  label: z.string().trim().min(1).max(20),
  ask: z.boolean().default(false),
})

export const Column = z.object({
  key: z.string().regex(/^[a-z][a-z0-9_]*$/),
  name: z.string().trim().min(1).max(12),
  type: ColType,
  opts: z.array(Option).max(30).optional(),
})

/** 記録表のテンプレート。アプリとEdge Function（AI生成）で同じ定義を使う */
export const Template = z
  .object({ cols: z.array(Column).min(1).max(10) })
  .refine((t) => t.cols.filter((c) => c.type === 'game').length <= 1, 'G数の列は1つまでです')
  .refine((t) => t.cols.filter((c) => c.type === 'invest').length <= 1, '投資の列は1つまでです')
  .refine((t) => new Set(t.cols.map((c) => c.key)).size === t.cols.length, '列のキーが重複しています')

export type ColType = z.infer<typeof ColType>
export type Option = z.infer<typeof Option>
export type Column = z.infer<typeof Column>
export type Template = z.infer<typeof Template>

const opt = (label: string, ask = false): Option => ({ label, ask })

/** 基本のレイアウト（D：G数／E：イベント／F：投資／G：メモ） */
export const baseTemplate = (): Template => ({
  cols: [
    { key: 'g', name: 'G数', type: 'game' },
    { key: 'ev', name: 'イベント', type: 'choice', opts: [opt('CZ', true), opt('上位CZ', true), opt('BIG'), opt('REG'), opt('AT')] },
    { key: 'inv', name: '投資', type: 'invest' },
    { key: 'memo', name: 'メモ', type: 'tags', opts: [] },
  ],
})
