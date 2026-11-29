import { useSyncExternalStore } from 'react'
import type { Recurring, SavingsPlan, Todo } from '../db/types'
import { toDateKey } from './date'
import { upcomingRecurringAlarms } from './recurringAlarms'
import { nextAlarm } from './savings'
import { upcomingTodoAlarms } from './todoAlarms'

/**
 * 알림 한곳에서 관리 (사용자 요청 2026-11-29)
 * 종류마다 켜고 끈다. 끄면 그 종류의 예약 알림을 모두 지우고(폰), 웹에서도 띄우지 않는다.
 * 하나하나의 시간(할 일 시간, 적금 알림 시각 …)은 원래 있던 곳에서 정한다.
 * 스크랩 다시 보기는 원래 설정(useResurfaceSettings)의 notify 를 그대로 쓴다.
 */
export type NotifyKind = 'todo' | 'savings' | 'recurring' | 'budget'
export type NotifyPrefs = Record<NotifyKind, boolean>

export const DEFAULT_NOTIFY: NotifyPrefs = { todo: true, savings: true, recurring: true, budget: true }

const KEY = 'tidy.notifyPrefs'
const EVENT = 'tidy:notify-prefs'

/** 저장된 값을 읽어 빠진 칸은 기본값(켬)으로 채운다. 망가진 값이면 모두 기본값 */
export function parseNotifyPrefs(raw: string | null): NotifyPrefs {
  if (!raw) return { ...DEFAULT_NOTIFY }
  try {
    const v = JSON.parse(raw) as Partial<Record<NotifyKind, unknown>>
    const out = { ...DEFAULT_NOTIFY }
    for (const k of Object.keys(DEFAULT_NOTIFY) as NotifyKind[]) if (typeof v?.[k] === 'boolean') out[k] = v[k] as boolean
    return out
  } catch {
    return { ...DEFAULT_NOTIFY }
  }
}

function read(): string | null {
  try {
    return localStorage.getItem(KEY)
  } catch {
    return null
  }
}

export const loadNotifyPrefs = () => parseNotifyPrefs(read())

export function setNotifyPref(kind: NotifyKind, on: boolean) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...loadNotifyPrefs(), [kind]: on }))
  } catch {
    /* 저장 못 하면 이번만 바뀐다 */
  }
  window.dispatchEvent(new Event(EVENT))
}

function subscribe(cb: () => void) {
  window.addEventListener(EVENT, cb)
  window.addEventListener('storage', cb)
  return () => {
    window.removeEventListener(EVENT, cb)
    window.removeEventListener('storage', cb)
  }
}

/** 알림 켜짐/꺼짐 (바뀌면 다시 그린다) */
export function useNotifyPrefs(): NotifyPrefs {
  const raw = useSyncExternalStore(subscribe, read, () => null)
  return parseNotifyPrefs(raw)
}

export interface NextAlarm {
  at: Date
  label: string
}

/** 종류마다 다음에 울릴 알림 하나 + 예약된 개수 (알림 화면에 보여 준다) */
export function nextAlarms(input: { todos: Todo[]; plans: SavingsPlan[]; rules: Recurring[] }, now: Date): Record<'todo' | 'savings' | 'recurring', { next: NextAlarm | null; count: number }> {
  const todo = upcomingTodoAlarms(input.todos, now)
  const rec = upcomingRecurringAlarms(input.rules, now)
  const today = toDateKey(now)
  const sav = input.plans
    .filter((p) => p.alarmOn === 1 && today < p.endDate)
    .map((p) => ({ p, at: nextAlarm(p, now) }))
    .filter((x): x is { p: SavingsPlan; at: Date } => x.at != null)
    .sort((a, b) => a.at.getTime() - b.at.getTime())
  return {
    todo: { next: todo[0] ? { at: todo[0].at, label: todo[0].todo.title } : null, count: todo.length },
    savings: { next: sav[0] ? { at: sav[0].at, label: sav[0].p.name } : null, count: sav.length },
    recurring: { next: rec[0] ? { at: rec[0].at, label: rec[0].rule.memo } : null, count: new Set(rec.map((r) => r.rule.id)).size },
  }
}

const DAYS = ['일', '월', '화', '수', '목', '금', '토']

/** '오늘 09:00' · '내일 21:30' · '12/3 (수) 08:00' */
export function whenLabel(at: Date, now: Date): string {
  const hm = `${String(at.getHours()).padStart(2, '0')}:${String(at.getMinutes()).padStart(2, '0')}`
  const d = toDateKey(at)
  if (d === toDateKey(now)) return `오늘 ${hm}`
  const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1)
  if (d === toDateKey(tomorrow)) return `내일 ${hm}`
  return `${at.getMonth() + 1}/${at.getDate()} (${DAYS[at.getDay()]}) ${hm}`
}
