import { describe, expect, it } from 'vitest'
import { ACCOUNT_ITEM, SETTINGS_GROUPS, filterSettings, isSettingsSection, settingsTitle } from '../../src/lib/settingsMenu'

const ids = (query: string) => filterSettings(query).map((it) => it.id)
const ALL_ITEMS = [ACCOUNT_ITEM, ...SETTINGS_GROUPS.flat()]
const NO_MATCH = '없는설정이름'

describe('설정 목록', () => {
  it('줄 id가 서로 겹치지 않는다 → 주소 하나에 화면 하나', () => {
    const all = ALL_ITEMS.map((it) => it.id)
    expect(new Set(all).size).toBe(all.length)
  })

  it('빈 묶음이 없다 → 둥근 카드가 비어 보이지 않는다', () => {
    expect(SETTINGS_GROUPS.every((g) => g.length > 0)).toBe(true)
  })
})

describe('isSettingsSection: 주소가 화면 있는 항목인지', () => {
  it.each(['account', 'customize', 'backup', 'pay', 'ai', 'update'])('%s → 화면 있음', (id) => {
    expect(isSettingsSection(id)).toBe(true)
  })

  it.each([
    ['guide', '바로 가이드를 여는 줄'],
    ['admin', '/admin 으로 가는 줄'],
    ['nope', '모르는 주소'],
    [undefined, '주소 없음 (/settings)'],
  ])('%s (%s) → 화면 없음, 첫 화면으로', (id) => {
    expect(isSettingsSection(id)).toBe(false)
  })
})

describe('settingsTitle', () => {
  it.each([
    ['account', '계정'],
    ['backup', '백업 및 데이터'],
    ['pay', '결제 알림 기록'],
  ] as const)('%s → %s', (id, title) => {
    expect(settingsTitle(id)).toBe(title)
  })
})

describe('filterSettings: 설정 검색', () => {
  it.each([
    ['꾸미기', 'customize', '제목 그대로'],
    ['지문', 'lock', '화면 안 기능 이름 (숨은 낱말)'],
    ['로그인', 'account', '맨 위 계정 카드도 찾는다'],
    ['gemini', 'ai', '영어 대소문자 무시'],
    ['자동백업', 'backup', '띄어쓰기 무시'],
    ['리마인더', 'notify', '알림 화면 숨은 낱말'],
    ['하단', 'tabs', '메뉴 화면 숨은 낱말'],
    ['첫 화면', 'start', '처음 열리는 화면 숨은 낱말'],
    ['복구', 'trash', '휴지통 숨은 낱말'],
    ['용량', 'storage', '저장 공간 숨은 낱말'],
  ])('"%s" → %s (%s)', (query, id) => {
    expect(ids(query)).toContain(id)
  })

  it('"캘린더" → 구글 · 삼성 둘 다', () => {
    expect(ids('캘린더')).toEqual(expect.arrayContaining(['google', 'samsung']))
  })

  it.each(['', '   '])('빈 검색어 "%s" → 아무것도 안 고른다 (그냥 목록을 보여 준다)', (query) => {
    expect(ids(query)).toEqual([])
  })

  it('없는 낱말 → 빈 결과', () => {
    expect(ids(NO_MATCH)).toEqual([])
  })

  it('관리자가 아니라 관리자 줄을 뺀 목록 → 검색에도 안 나온다', () => {
    const noAdmin = SETTINGS_GROUPS.map((g) => g.filter((it) => it.id !== 'admin'))
    expect(filterSettings('관리자', noAdmin).map((it) => it.id)).not.toContain('admin')
    expect(filterSettings('관리자').map((it) => it.id)).toContain('admin')
  })
})
