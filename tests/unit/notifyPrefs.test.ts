import { describe, expect, it } from 'vitest'
import type { Recurring, SavingsPlan, Todo } from '../../src/db/types'
import { DEFAULT_NOTIFY, nextAlarms, parseNotifyPrefs, whenLabel } from '../../src/lib/notifyPrefs'

const NOW = new Date(2026, 10, 29, 15, 0) // 2026-11-29 (일) 15:00
const ISO = '2026-11-01T00:00:00.000Z'
const NOT_DONE = 0 as const

const todoAt = (id: number, title: string, dueDate: string, remindAt: string): Todo => ({
  id, title, isCompleted: NOT_DONE, completedAt: null, dueDate, remindAt, priority: 'MEDIUM', createdAt: ISO, updatedAt: ISO,
})

describe('parseNotifyPrefs: 저장된 알림 설정 읽기', () => {
  it('저장된 것이 없다 → 모두 켬', () => {
    expect(parseNotifyPrefs(null)).toEqual(DEFAULT_NOTIFY)
  })

  it('할 일만 끈 값 → 할 일만 끔, 나머지는 켬', () => {
    expect(parseNotifyPrefs(JSON.stringify({ todo: false }))).toEqual({ ...DEFAULT_NOTIFY, todo: false })
  })

  it.each([
    ['망가진 JSON', '{todo:'],
    ['배열', '[1,2]'],
    ['null', 'null'],
  ])('%s → 모두 켬 (기본값)', (_, raw) => {
    expect(parseNotifyPrefs(raw)).toEqual(DEFAULT_NOTIFY)
  })

  it('true/false 가 아닌 값 ("no", 0) → 그 칸은 기본값(켬)', () => {
    expect(parseNotifyPrefs(JSON.stringify({ budget: 'no', savings: 0 }))).toEqual(DEFAULT_NOTIFY)
  })
})

describe('whenLabel: 다음 알림 시각 글자', () => {
  it.each([
    [new Date(2026, 10, 29, 21, 30), '오늘 21:30'],
    [new Date(2026, 10, 30, 9, 5), '내일 09:05'],
    [new Date(2026, 11, 1, 0, 0), '12/1 (화) 00:00'],
    [new Date(2026, 10, 29, 23, 59), '오늘 23:59'],
    [new Date(2026, 10, 30, 0, 0), '내일 00:00'],
  ])('%s → %s', (at, text) => {
    expect(whenLabel(at, NOW)).toBe(text)
  })
})

describe('nextAlarms: 종류마다 다음 알림', () => {
  it('아무것도 없다 → 다음 알림 없음 · 0개', () => {
    const r = nextAlarms({ todos: [], plans: [], rules: [] }, NOW)
    expect(r.todo).toEqual({ next: null, count: 0 })
    expect(r.savings).toEqual({ next: null, count: 0 })
    expect(r.recurring).toEqual({ next: null, count: 0 })
  })

  it('할 일 두 개 → 더 빠른 것이 다음, 개수 2', () => {
    const todos = [todoAt(1, '운동', '2026-11-30', '09:00'), todoAt(2, '장보기', '2026-11-29', '18:00')]
    const r = nextAlarms({ todos, plans: [], rules: [] }, NOW)
    expect(r.todo.next?.label).toBe('장보기')
    expect(r.todo.count).toBe(2)
  })

  it('이미 지난 시각의 할 일 → 다음 알림에 안 들어감', () => {
    const r = nextAlarms({ todos: [todoAt(1, '아침 약', '2026-11-29', '08:00')], plans: [], rules: [] }, NOW)
    expect(r.todo).toEqual({ next: null, count: 0 })
  })

  it('알림 켠 적금 · 끈 적금 → 켠 것만', () => {
    const base = { schedule: { freq: 'daily' }, startDate: '2026-11-01', endDate: '2027-11-01', alarmTime: '20:00', amount: 10000 } as unknown as SavingsPlan
    const plans = [{ ...base, id: 1, name: '여행 적금', alarmOn: 1 }, { ...base, id: 2, name: '끈 적금', alarmOn: 0 }] as SavingsPlan[]
    const r = nextAlarms({ todos: [], plans, rules: [] as Recurring[] }, NOW)
    expect(r.savings.next?.label).toBe('여행 적금')
    expect(whenLabel(r.savings.next!.at, NOW)).toBe('오늘 20:00')
    expect(r.savings.count).toBe(1)
  })

  it('끝난 적금 (끝 날짜가 오늘) → 안 들어감', () => {
    const plan = { id: 1, name: '끝난 적금', alarmOn: 1, schedule: { freq: 'daily' }, startDate: '2026-01-01', endDate: '2026-11-29', alarmTime: '20:00' } as unknown as SavingsPlan
    expect(nextAlarms({ todos: [], plans: [plan], rules: [] }, NOW).savings.count).toBe(0)
  })
})
