import { useMemo, useSyncExternalStore } from 'react'

/**
 * 메뉴(폰 아래 탭 · 컴퓨터 왼쪽 메뉴) 고르기 · 순서 바꾸기 (사용자 요청 2026-11-29)
 * 설정은 언제나 따로 있다 (폰은 위쪽 톱니바퀴, 컴퓨터는 메뉴 맨 아래).
 */
export type TabId = 'dashboard' | 'money' | 'todos' | 'diary' | 'calendar' | 'scraps' | 'memo' | 'report' | 'route'

export interface TabDef {
  id: TabId
  to: string
  label: string
}

/** 고를 수 있는 메뉴 전부 (처음 순서) */
export const ALL_TABS: TabDef[] = [
  { id: 'dashboard', to: '/', label: '대시보드' },
  { id: 'money', to: '/money', label: '가계부' },
  { id: 'todos', to: '/todos', label: '할 일' },
  { id: 'diary', to: '/diary', label: '일기' },
  { id: 'calendar', to: '/calendar', label: '캘린더' },
  { id: 'scraps', to: '/scraps', label: '스크랩' },
  { id: 'memo', to: '/memo', label: '메모' },
  { id: 'report', to: '/report', label: '리포트' },
  { id: 'route', to: '/route', label: '이동 기록' },
]

/** 처음에 숨겨 둔 메뉴 (메모는 2026-11-18 사용자 요청으로 숨김) */
export const DEFAULT_HIDDEN: TabId[] = ['memo', 'report', 'route']

/** 폰 아래 탭에 한 번에 들어가는 수 */
export const MAX_TABS = 6
export const MIN_TABS = 2

export interface TabPrefs {
  order: TabId[]
  hidden: TabId[]
}

const isTab = (v: unknown): v is TabId => ALL_TABS.some((t) => t.id === v)

/**
 * 저장된 값을 고친다: 모르는 메뉴는 빼고, 빠진 메뉴는 원래 자리 근처(뒤)에 숨긴 채로 붙인다.
 * 보이는 메뉴가 MIN_TABS 보다 적으면 처음 값, MAX_TABS 보다 많으면 뒤쪽을 숨긴다.
 */
export function cleanTabPrefs(raw: unknown): TabPrefs {
  const v = (raw && typeof raw === 'object' ? raw : {}) as { order?: unknown; hidden?: unknown }
  const order: TabId[] = []
  for (const id of Array.isArray(v.order) ? v.order : []) if (isTab(id) && !order.includes(id)) order.push(id)
  const known = new Set(order)
  for (const t of ALL_TABS) if (!known.has(t.id)) order.push(t.id)
  const hidden = new Set<TabId>(Array.isArray(v.hidden) ? v.hidden.filter(isTab) : DEFAULT_HIDDEN)
  // 새로 생긴 메뉴(저장할 때 없던 것)는 숨긴 채로 시작
  if (Array.isArray(v.order)) for (const t of ALL_TABS) if (!known.has(t.id)) hidden.add(t.id)
  const visible = order.filter((id) => !hidden.has(id))
  if (visible.length < MIN_TABS) return { order: ALL_TABS.map((t) => t.id), hidden: [...DEFAULT_HIDDEN] }
  for (const id of visible.slice(MAX_TABS)) hidden.add(id)
  return { order, hidden: order.filter((id) => hidden.has(id)) }
}

/** 보이는 메뉴만 순서대로 */
export const visibleTabs = (p: TabPrefs): TabDef[] => p.order.filter((id) => !p.hidden.includes(id)).map((id) => ALL_TABS.find((t) => t.id === id)!)

/** 한 칸 위(-1) · 아래(+1)로 옮긴다. 끝에서는 그대로 */
export function moveTab(p: TabPrefs, id: TabId, dir: -1 | 1): TabPrefs {
  const i = p.order.indexOf(id)
  const j = i + dir
  if (i < 0 || j < 0 || j >= p.order.length) return p
  const order = [...p.order]
  ;[order[i], order[j]] = [order[j], order[i]]
  return { ...p, order }
}

/** 보이기 / 숨기기. 보이는 메뉴가 MIN_TABS 밑이나 MAX_TABS 위가 되면 그대로 두고 이유를 돌려준다 */
export function toggleTab(p: TabPrefs, id: TabId): { prefs: TabPrefs; error?: string } {
  const showing = !p.hidden.includes(id)
  const count = p.order.length - p.hidden.length
  if (showing && count <= MIN_TABS) return { prefs: p, error: `메뉴는 ${MIN_TABS}개 이상 있어야 해요` }
  if (!showing && count >= MAX_TABS) return { prefs: p, error: `아래 탭에는 ${MAX_TABS}개까지 들어가요. 하나를 먼저 빼 주세요` }
  return { prefs: { ...p, hidden: showing ? [...p.hidden, id] : p.hidden.filter((x) => x !== id) } }
}

const KEY = 'tidy.navTabs'
const EVENT = 'tidy:nav-tabs'

function read(): string | null {
  try {
    return localStorage.getItem(KEY)
  } catch {
    return null
  }
}

export function parseTabPrefs(raw: string | null): TabPrefs {
  if (!raw) return cleanTabPrefs(null)
  try {
    return cleanTabPrefs(JSON.parse(raw))
  } catch {
    return cleanTabPrefs(null)
  }
}

export function saveTabPrefs(p: TabPrefs | null) {
  try {
    if (p) localStorage.setItem(KEY, JSON.stringify(p))
    else localStorage.removeItem(KEY)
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

export function useTabPrefs(): TabPrefs {
  const raw = useSyncExternalStore(subscribe, read, () => null)
  return useMemo(() => parseTabPrefs(raw), [raw])
}
