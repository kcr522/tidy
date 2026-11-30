import { useLiveQuery } from 'dexie-react-hooks'
import { NotebookPen, ListChecks, RotateCcw, Trash2, Wallet } from 'lucide-react'
import { useState } from 'react'
import type { TrashKind } from '../../db/types'
import { TRASH_DAYS, TRASH_KIND_LABEL, trashDaysLeft } from '../../lib/trash'
import { trashRepo } from '../../repositories/trashRepo'
import ConfirmDialog from '../common/ConfirmDialog'
import { useToast } from '../common/Toast'

const KIND_ICON: Record<TrashKind, typeof Wallet> = { transactions: Wallet, todos: ListChecks, memos: NotebookPen }
const FILTERS: (TrashKind | 'all')[] = ['all', 'transactions', 'todos', 'memos']

/** 설정 > 휴지통: 지운 가계부 · 할 일 · 메모를 30일 동안 되살린다 (사용자 요청 2026-11-29) */
export default function TrashCard() {
  const toast = useToast()
  const items = useLiveQuery(() => trashRepo.list(), [])
  const [filter, setFilter] = useState<TrashKind | 'all'>('all')
  const [emptying, setEmptying] = useState(false)
  const [now] = useState(() => new Date())
  const shown = (items ?? []).filter((t) => filter === 'all' || t.kind === filter)

  async function restore(id: number) {
    const kind = await trashRepo.restore(id)
    if (kind) toast(`${TRASH_KIND_LABEL[kind]}에 되살렸어요`)
  }

  return (
    <section className="card overflow-hidden">
      <div className="flex items-start gap-3 px-5 pt-5 pb-3">
        <div className="min-w-0 flex-1">
          <h2 className="font-bold">휴지통</h2>
          <p className="text-sm break-keep text-slate-500">지운 가계부 · 할 일 · 메모를 {TRASH_DAYS}일 동안 보관해요. 날짜가 지나면 저절로 영영 지워져요.</p>
        </div>
        {items && items.length > 0 && (
          <button type="button" onClick={() => setEmptying(true)} className="tap shrink-0 rounded-full bg-slate-100 px-3 py-1.5 text-xs font-bold text-expense">
            비우기
          </button>
        )}
      </div>
      <div className="flex gap-1.5 overflow-x-auto px-5 pb-3" role="tablist" aria-label="종류">
        {FILTERS.map((f) => {
          const n = (items ?? []).filter((t) => f === 'all' || t.kind === f).length
          return (
            <button
              key={f}
              type="button"
              role="tab"
              aria-selected={filter === f}
              onClick={() => setFilter(f)}
              className={`tap shrink-0 rounded-full px-3 py-1.5 text-xs font-bold ${filter === f ? 'bg-grad on-grad' : 'bg-slate-100 text-slate-500'}`}
            >
              {f === 'all' ? '전체' : TRASH_KIND_LABEL[f]} {n}
            </button>
          )
        })}
      </div>
      {shown.length === 0 ? (
        <div className="flex flex-col items-center gap-2 border-t border-slate-100 px-5 py-10 text-slate-400">
          <Trash2 className="size-8" aria-hidden />
          <p className="text-sm">휴지통이 비어 있어요</p>
        </div>
      ) : (
        <ul>
          {shown.map((t) => {
            const Icon = KIND_ICON[t.kind]
            const left = Math.max(1, trashDaysLeft(t.deletedAt, now))
            return (
              <li key={t.id} className="flex items-center gap-3 border-t border-slate-100 px-5 py-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-500">
                  <Icon className="size-[18px]" aria-hidden />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[15px] font-semibold text-slate-800">{t.title}</p>
                  <p className={`text-xs ${left <= 3 ? 'text-expense' : 'text-slate-400'}`}>
                    {TRASH_KIND_LABEL[t.kind]} · {left}일 남음
                  </p>
                </div>
                <button type="button" onClick={() => void restore(t.id!)} className="tap flex shrink-0 items-center gap-1 rounded-full bg-brand-50 px-3 py-2 text-xs font-bold text-brand-700">
                  <RotateCcw className="size-3.5" aria-hidden />
                  되살리기
                </button>
              </li>
            )
          })}
        </ul>
      )}
      <ConfirmDialog
        open={emptying}
        title="휴지통 비우기"
        message="휴지통에 있는 것을 모두 영영 지울까요? 되돌릴 수 없어요."
        confirmLabel="비우기"
        danger
        onConfirm={() =>
          void trashRepo.empty().then(() => {
            setEmptying(false)
            toast('휴지통을 비웠어요')
          })
        }
        onCancel={() => setEmptying(false)}
      />
    </section>
  )
}
