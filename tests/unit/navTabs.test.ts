import { describe, expect, it } from 'vitest'
import { ALL_TABS, DEFAULT_HIDDEN, MAX_TABS, cleanTabPrefs, moveTab, parseStartTab, parseTabPrefs, startRedirect, toggleTab, visibleTabs, type TabId, type TabPrefs } from '../../src/lib/navTabs'

const ids = (p: TabPrefs) => visibleTabs(p).map((t) => t.id)
const DEFAULT_VISIBLE: TabId[] = ['dashboard', 'money', 'todos', 'diary', 'calendar', 'scraps']
const ALL_IDS = ALL_TABS.map((t) => t.id)

describe('parseTabPrefs · cleanTabPrefs: 저장된 메뉴 읽기', () => {
  it('저장된 것이 없다 → 원래 메뉴 6개 (메모 · 리포트 · 이동 기록은 숨김)', () => {
    const p = parseTabPrefs(null)
    expect(ids(p)).toEqual(DEFAULT_VISIBLE)
    expect(p.hidden).toEqual(DEFAULT_HIDDEN)
  })

  it.each([['망가진 JSON', '{order:'], ['숫자', '42']])('%s → 처음 값', (_, raw) => {
    expect(ids(parseTabPrefs(raw))).toEqual(DEFAULT_VISIBLE)
  })

  it('순서를 바꾸고 메모를 켠 값 → 그 순서 그대로', () => {
    const p = cleanTabPrefs({ order: ['todos', 'dashboard', 'memo', ...ALL_IDS], hidden: ['diary', 'report', 'route'] })
    expect(ids(p)).toEqual(['todos', 'dashboard', 'memo', 'money', 'calendar', 'scraps'])
  })

  it('모르는 메뉴 · 겹친 메뉴 → 빼고 읽는다', () => {
    const p = cleanTabPrefs({ order: ['games', 'money', 'money', ...ALL_IDS], hidden: [...DEFAULT_HIDDEN, 'games'] })
    expect(p.order).toHaveLength(ALL_TABS.length)
    expect(p.order[0]).toBe('money')
    expect(p.hidden).not.toContain('games')
  })

  it('저장할 때 없던 새 메뉴 → 뒤에 숨긴 채로 붙는다', () => {
    const old = ALL_IDS.filter((id) => id !== 'route')
    const p = cleanTabPrefs({ order: old, hidden: ['memo', 'report'] })
    expect(p.order.at(-1)).toBe('route')
    expect(p.hidden).toContain('route')
  })

  it.each([
    [1, '1개만 보임 → 처음 값', DEFAULT_VISIBLE],
    [2, '2개 보임 → 그대로', ['dashboard', 'money']],
  ] as const)('보이는 메뉴 %i개 (%s)', (n, _, expected) => {
    const hidden = ALL_IDS.slice(n)
    expect(ids(cleanTabPrefs({ order: ALL_IDS, hidden }))).toEqual(expected)
  })

  it.each([
    [MAX_TABS, MAX_TABS],
    [MAX_TABS + 1, MAX_TABS],
  ])('보이는 메뉴 %i개 → %i개까지만 보인다', (n, shown) => {
    expect(ids(cleanTabPrefs({ order: ALL_IDS, hidden: ALL_IDS.slice(n) }))).toHaveLength(shown)
  })
})

describe('moveTab: 순서 바꾸기', () => {
  const base = parseTabPrefs(null)
  it('가계부를 위로 → 대시보드와 자리를 바꾼다', () => {
    expect(moveTab(base, 'money', -1).order.slice(0, 2)).toEqual(['money', 'dashboard'])
  })
  it('할 일을 아래로 → 일기와 자리를 바꾼다', () => {
    expect(moveTab(base, 'todos', 1).order.slice(2, 4)).toEqual(['diary', 'todos'])
  })
  it.each([
    ['dashboard', -1, '맨 위에서 위로'],
    ['route', 1, '맨 아래에서 아래로'],
  ] as const)('%s %i (%s) → 그대로', (id, dir) => {
    expect(moveTab(base, id, dir)).toBe(base)
  })
})

describe('toggleTab: 보이기 · 숨기기', () => {
  const base = parseTabPrefs(null)
  it('6개일 때 메모 켜기 → 안 되고 이유를 알려 준다', () => {
    const r = toggleTab(base, 'memo')
    expect(r.prefs).toBe(base)
    expect(r.error).toContain(`${MAX_TABS}개까지`)
  })
  it('5개일 때 메모 켜기 → 켜진다', () => {
    const five = toggleTab(base, 'scraps').prefs
    const r = toggleTab(five, 'memo')
    expect(r.error).toBeUndefined()
    expect(ids(r.prefs)).toContain('memo')
  })
  it('2개일 때 하나 끄기 → 안 된다', () => {
    const two = cleanTabPrefs({ order: ALL_IDS, hidden: ALL_IDS.slice(2) })
    expect(toggleTab(two, 'money').error).toContain('2개 이상')
  })
  it('3개일 때 하나 끄기 → 2개가 된다', () => {
    const three = cleanTabPrefs({ order: ALL_IDS, hidden: ALL_IDS.slice(3) })
    expect(ids(toggleTab(three, 'money').prefs)).toEqual(['dashboard', 'todos'])
  })
})

describe('처음 열리는 화면', () => {
  it.each([
    [null, 'dashboard', '저장된 것이 없다'],
    ['money', 'money', '가계부를 골랐다'],
    ['games', 'dashboard', '모르는 값'],
  ] as const)('저장 값 %s (%s) → %s', (raw, expected) => {
    expect(parseStartTab(raw)).toBe(expected)
  })

  it.each([
    ['/', 'todos', '/todos', '켜서 첫 화면 + 할 일 고름'],
    ['/', 'memo', '/memo', '메뉴에 숨긴 메모도 열린다'],
    ['/', 'dashboard', null, '대시보드 고름 → 옮기지 않음'],
    ['/money', 'todos', null, '위젯 · 알림으로 다른 화면을 열었다 → 그대로'],
    ['/share', 'todos', null, '공유로 열었다 → 그대로'],
  ] as const)('첫 주소 %s · 고른 화면 %s → %s (%s)', (path, start, to) => {
    expect(startRedirect(path, start)).toBe(to)
  })
})
