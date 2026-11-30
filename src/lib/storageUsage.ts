/**
 * 저장 공간 보기 (사용자 요청 2026-11-29)
 * 기록마다 대략 몇 바이트인지 세서 구역별 합계와 큰 것부터 보여 준다.
 * 사진 · 파일은 data URL 글자나 Blob 으로 들어 있어서 이것이 거의 전부를 차지한다.
 */

/** 값 하나의 대략 크기 (바이트). 글자는 UTF-8 기준, Blob 은 실제 크기 */
export function approxBytes(v: unknown): number {
  if (v == null) return 0
  if (typeof v === 'string') return utf8Length(v)
  if (typeof v === 'number') return 8
  if (typeof v === 'boolean') return 4
  if (typeof Blob !== 'undefined' && v instanceof Blob) return v.size
  if (Array.isArray(v)) return v.reduce<number>((n, x) => n + approxBytes(x), 0)
  if (typeof v === 'object') {
    let n = 0
    for (const [k, x] of Object.entries(v)) n += k.length + approxBytes(x)
    return n
  }
  return 0
}

/** UTF-8 바이트 수 (한글 3바이트). 큰 data URL 도 빨리 세게 한 글자씩 */
function utf8Length(s: string): number {
  let n = 0
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i)
    if (c < 0x80) n += 1
    else if (c < 0x800) n += 2
    else if (c >= 0xd800 && c <= 0xdbff) {
      n += 4
      i++
    } else n += 3
  }
  return n
}

export type StorageSection = 'money' | 'todo' | 'diary' | 'memo' | 'scrap' | 'calendar' | 'trash' | 'photos'

export const SECTION_LABEL: Record<StorageSection, string> = {
  money: '가계부',
  todo: '할 일 · 습관',
  diary: '일기',
  memo: '메모',
  scrap: '스크랩',
  calendar: '캘린더',
  trash: '휴지통',
  photos: '꾸미기 사진',
}

/** DB 표 → 구역 */
export const TABLE_SECTION: Record<string, StorageSection> = {
  transactions: 'money',
  recurring: 'money',
  budgets: 'money',
  savings: 'money',
  payMethods: 'money',
  moneyCategories: 'money',
  merchantAliases: 'money',
  todos: 'todo',
  todoCategories: 'todo',
  habits: 'todo',
  habitChecks: 'todo',
  diaries: 'diary',
  stickers: 'diary',
  memos: 'memo',
  memoFolders: 'memo',
  bookmarks: 'scrap',
  scrapMedia: 'scrap',
  scrapCategories: 'scrap',
  events: 'calendar',
  trash: 'trash',
}

/** 큰 기록 하나 (어디 있는지 · 눌렀을 때 갈 곳) */
export interface BigItem {
  section: StorageSection
  title: string
  bytes: number
  to: string
  state?: unknown
}

/** 표 하나의 기록 → 큰 기록 목록에 넣을 정보. 넣을 만한 표가 아니면 null */
export function describeRow(table: string, row: Record<string, unknown>): Omit<BigItem, 'bytes'> | null {
  switch (table) {
    case 'diaries':
      return { section: 'diary', title: `${row.date} 일기`, to: '/diary', state: { date: row.date } }
    case 'memos':
      return { section: 'memo', title: String(row.title || String(row.text ?? '').split('\n')[0] || '메모').slice(0, 40), to: '/memo', state: { memoId: row.id } }
    case 'todos':
      return { section: 'todo', title: String(row.title || '할 일'), to: '/todos' }
    case 'events':
      return { section: 'calendar', title: `${row.startDate ?? ''} ${row.title ?? '일정'}`.trim(), to: '/calendar' }
    case 'scrapMedia':
      return { section: 'scrap', title: row.kind === 'capture' ? '스크랩 캡처 화면' : '스크랩 사진', to: '/scraps', state: { openScrap: row.bookmarkId } }
    case 'bookmarks':
      return { section: 'scrap', title: String(row.title || row.url || '스크랩'), to: '/scraps', state: { openScrap: row.id } }
    case 'transactions':
      return { section: 'money', title: `${row.date} ${row.memo || row.category}`, to: '/money' }
    case 'trash':
      return { section: 'trash', title: `휴지통 · ${row.title}`, to: '/settings/trash' }
    default:
      return null
  }
}

export interface StorageReport {
  total: number
  sections: { section: StorageSection; bytes: number }[]
  biggest: BigItem[]
}

/** 표마다 기록을 받아 구역별 합계(큰 순)와 큰 기록 top N을 만든다. 같은 기록의 사진 Blob 은 bookmarkId 로 묶지 않고 따로 센다 */
export function buildReport(tables: Record<string, Record<string, unknown>[]>, photoBytes = 0, top = 10, minBig = 100 * 1024): StorageReport {
  const sums = new Map<StorageSection, number>()
  const big: BigItem[] = []
  for (const [table, rows] of Object.entries(tables)) {
    const section = TABLE_SECTION[table]
    if (!section) continue
    for (const row of rows) {
      const bytes = approxBytes(row)
      sums.set(section, (sums.get(section) ?? 0) + bytes)
      if (bytes < minBig) continue
      const d = describeRow(table, row)
      if (d) big.push({ ...d, bytes })
    }
  }
  if (photoBytes > 0) sums.set('photos', photoBytes)
  const sections = [...sums].filter(([, b]) => b > 0).map(([section, bytes]) => ({ section, bytes })).sort((a, b) => b.bytes - a.bytes)
  return { total: sections.reduce((n, s) => n + s.bytes, 0), sections, biggest: big.sort((a, b) => b.bytes - a.bytes).slice(0, top) }
}

/** 1,234 B · 12.3 KB · 4.5 MB · 1.2 GB */
export function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`
  const units = ['KB', 'MB', 'GB']
  let v = n / 1024
  let i = 0
  while (v >= 1024 && i < units.length - 1) {
    v /= 1024
    i++
  }
  return `${v >= 100 ? Math.round(v) : v.toFixed(1)} ${units[i]}`
}
