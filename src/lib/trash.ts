import type { Memo, Todo, Transaction, TrashKind } from '../db/types'
import { formatWon } from './format'

/** 휴지통에 두는 날 수 */
export const TRASH_DAYS = 30
const DAY = 86_400_000

export const TRASH_KIND_LABEL: Record<TrashKind, string> = { transactions: '가계부', todos: '할 일', memos: '메모' }

/** 휴지통 목록에 보일 한 줄 */
export function trashTitle(kind: TrashKind, data: unknown): string {
  if (kind === 'transactions') {
    const t = data as Transaction
    const sign = t.type === 'INCOME' ? '+' : '-'
    return `${t.memo || t.category} ${sign}${formatWon(t.amount)} · ${Number(t.date.slice(5, 7))}/${Number(t.date.slice(8, 10))}`
  }
  if (kind === 'todos') return (data as Todo).title || '제목 없는 할 일'
  const m = data as Memo
  return m.title || m.text?.split('\n')[0]?.slice(0, 40) || '빈 메모'
}

/** 며칠 뒤에 영영 지워지는지 (방금 지움 = 30, 마지막 하루 = 1, 다 지나면 0 이하) */
export function trashDaysLeft(deletedAt: string, now: Date): number {
  const gone = new Date(deletedAt).getTime() + TRASH_DAYS * DAY
  return Math.ceil((gone - now.getTime()) / DAY)
}

/** 30일이 다 지나서 영영 지울 것인지 */
export const isTrashExpired = (deletedAt: string, now: Date) => now.getTime() - new Date(deletedAt).getTime() >= TRASH_DAYS * DAY
