import { describe, expect, it } from 'vitest'
import { approxBytes, buildReport, describeRow, formatBytes } from '../../src/lib/storageUsage'

const KB = 1024
const MB = 1024 * KB
const BIG = 'a'.repeat(200 * KB)
const SMALL = 'a'.repeat(10)

describe('approxBytes: 대략 크기', () => {
  it.each([
    ['영어 3글자', 'abc', 3],
    ['한글 2글자 (3바이트씩)', '김밥', 6],
    ['이모지 1개 (4바이트)', '🍙', 4],
    ['숫자', 42, 8],
    ['null', null, 0],
    ['배열', ['ab', 'c'], 3],
    ['객체 (키 글자 + 값)', { ab: 'cd' }, 4],
  ] as const)('%s → %i', (_, v, n) => {
    expect(approxBytes(v)).toBe(n)
  })

  it('Blob → 실제 크기', () => {
    expect(approxBytes(new Blob(['12345']))).toBe(5)
  })
})

describe('formatBytes', () => {
  it.each([
    [0, '0 B'],
    [1023, '1023 B'],
    [1024, '1.0 KB'],
    [1536, '1.5 KB'],
    [150 * KB, '150 KB'],
    [MB - 1, '1024 KB'],
    [MB, '1.0 MB'],
    [3.25 * 1024 * MB, '3.3 GB'],
  ])('%i → %s', (n, text) => {
    expect(formatBytes(n)).toBe(text)
  })
})

describe('describeRow: 큰 기록이 어디 있는지', () => {
  it.each([
    ['diaries', { date: '2026-11-28' }, '2026-11-28 일기', '/diary', { date: '2026-11-28' }],
    ['memos', { id: 3, title: '', text: '장보기\n우유' }, '장보기', '/memo', { memoId: 3 }],
    ['scrapMedia', { bookmarkId: 7, kind: 'capture' }, '스크랩 캡처 화면', '/scraps', { openScrap: 7 }],
  ] as const)('%s → %s (%s)', (table, row, title, to, state) => {
    expect(describeRow(table, row)).toMatchObject({ title, to, state })
  })

  it('모르는 표 (예: 습관 체크) → null', () => {
    expect(describeRow('habitChecks', {})).toBeNull()
  })
})

describe('buildReport: 구역별 합계 · 큰 것부터', () => {
  const tables = {
    diaries: [{ date: '2026-11-28', photos: [BIG] }, { date: '2026-11-27', text: SMALL }],
    memos: [{ id: 1, title: '여행', attachments: [BIG, BIG] }],
    transactions: [{ date: '2026-11-28', memo: '김밥', amount: 4500 }],
    unknownTable: [{ x: BIG }],
  }

  it('구역은 큰 순서 · 모르는 표는 빼고 셈', () => {
    const r = buildReport(tables)
    expect(r.sections.map((s) => s.section)).toEqual(['memo', 'diary', 'money'])
    expect(r.total).toBe(r.sections.reduce((n, s) => n + s.bytes, 0))
  })

  it('100KB 넘는 기록만 큰 것 목록에, 큰 순서로', () => {
    const r = buildReport(tables)
    expect(r.biggest.map((b) => b.title)).toEqual(['여행', '2026-11-28 일기'])
  })

  // { photos: [글자] } 의 크기 = 'photos' 6바이트 + 글자 수
  const MIN = 1000
  it.each([
    [MIN - 1, 0, '기준 바로 아래 → 목록에 없음'],
    [MIN, 1, '딱 기준 → 목록에 있음'],
  ])('기록 크기 %i바이트 → 큰 것 %i개 (%s)', (size, n) => {
    const r = buildReport({ diaries: [{ photos: ['a'.repeat(size - 6)] }] }, 0, 10, MIN)
    expect(r.biggest).toHaveLength(n)
  })

  it('꾸미기 사진 크기 → 따로 한 구역', () => {
    const r = buildReport({}, 2 * MB)
    expect(r.sections).toEqual([{ section: 'photos', bytes: 2 * MB }])
  })

  it('top 개수만큼만', () => {
    const many = { diaries: Array.from({ length: 15 }, (_, i) => ({ date: `2026-11-${String(i + 1).padStart(2, '0')}`, photos: [BIG] })) }
    expect(buildReport(many, 0, 10).biggest).toHaveLength(10)
  })
})
