import 'fake-indexeddb/auto'
import { afterEach, describe, expect, it } from 'vitest'
import { TidyDB } from '../../src/db/database'
import { TRASH_DAYS, isTrashExpired, trashDaysLeft, trashTitle } from '../../src/lib/trash'
import { createBackupRepo } from '../../src/repositories/backupRepo'
import { createMemoRepo } from '../../src/repositories/memoRepo'
import { createTodoRepo } from '../../src/repositories/todoRepo'
import { createTransactionRepo } from '../../src/repositories/transactionRepo'
import { createTrashRepo } from '../../src/repositories/trashRepo'

let db: TidyDB
let n = 0
const fresh = () => (db = new TidyDB(`trash-test-${++n}`))
afterEach(async () => {
  await db?.delete()
})

const DAY = 86_400_000
const DELETED = '2026-11-01T00:00:00.000Z'
const at = (ms: number) => new Date(new Date(DELETED).getTime() + ms)
const ISO = '2026-11-01T00:00:00.000Z'

describe('trashTitle: 휴지통 한 줄', () => {
  it.each([
    ['transactions', { type: 'EXPENSE', amount: 4500, category: '식비', date: '2026-11-28', memo: '김밥' }, '김밥 -4,500원 · 11/28'],
    ['transactions', { type: 'INCOME', amount: 10000, category: '용돈', date: '2026-11-28', memo: '' }, '용돈 +10,000원 · 11/28'],
    ['todos', { title: '장보기' }, '장보기'],
    ['todos', { title: '' }, '제목 없는 할 일'],
    ['memos', { title: '', text: '첫 줄\n둘째 줄' }, '첫 줄'],
    ['memos', { title: '', text: '' }, '빈 메모'],
  ] as const)('%s %j → %s', (kind, data, title) => {
    expect(trashTitle(kind, data)).toBe(title)
  })
})

describe('며칠 남았나 · 다 지났나', () => {
  it.each([
    [0, TRASH_DAYS, false, '방금 지움'],
    [(TRASH_DAYS - 1) * DAY, 1, false, '29일째: 마지막 하루'],
    [TRASH_DAYS * DAY - 1, 1, false, '30일 되기 1ms 전'],
    [TRASH_DAYS * DAY, 0, true, '딱 30일'],
  ])('지운 뒤 %ims → %i일 남음, 지움=%s (%s)', (ms, left, expired) => {
    expect(trashDaysLeft(DELETED, at(ms))).toBe(left)
    expect(isTrashExpired(DELETED, at(ms))).toBe(expired)
  })
})

describe('휴지통 저장소', () => {
  it('가계부 내역 지우기 → 목록에서 사라지고 휴지통에 들어간다', async () => {
    fresh()
    const tx = createTransactionRepo(db)
    const id = await tx.add({ type: 'EXPENSE', amount: 4500, category: '식비', date: '2026-11-28', memo: '김밥' })
    await tx.remove(id)
    expect(await db.transactions.get(id)).toBeUndefined()
    const [item] = await createTrashRepo(db).list()
    expect(item.kind).toBe('transactions')
    expect(item.key).toBe(id)
    expect(item.title).toContain('김밥')
  })

  it('되살리기 → 같은 id 그대로 돌아오고 휴지통에서 빠진다', async () => {
    fresh()
    const todos = createTodoRepo(db)
    const trash = createTrashRepo(db)
    const id = await todos.add({ title: '장보기', dueDate: null, priority: 'MEDIUM' })
    await todos.remove(id)
    const [item] = await trash.list()
    expect(await trash.restore(item.id!)).toBe('todos')
    expect((await db.todos.get(id))?.title).toBe('장보기')
    expect(await trash.list()).toHaveLength(0)
  })

  it('메모도 지우면 휴지통으로', async () => {
    fresh()
    const memos = createMemoRepo(db)
    const id = await db.memos.add({ title: '레시피', text: '김치찌개', createdAt: ISO, updatedAt: ISO })
    await memos.remove(id)
    expect((await createTrashRepo(db).list())[0].title).toBe('레시피')
  })

  it('없는 기록 지우기 → 휴지통에 아무것도 안 들어간다', async () => {
    fresh()
    await createTrashRepo(db).moveToTrash('todos', 999)
    expect(await db.trash.count()).toBe(0)
  })

  it('없는 휴지통 항목 되살리기 → null', async () => {
    fresh()
    expect(await createTrashRepo(db).restore(999)).toBeNull()
  })

  it('30일 지난 것만 영영 지운다', async () => {
    fresh()
    await db.trash.bulkAdd([
      { kind: 'todos', key: 1, title: '오래됨', data: {}, deletedAt: DELETED },
      { kind: 'todos', key: 2, title: '아직', data: {}, deletedAt: at(DAY).toISOString() },
    ])
    expect(await createTrashRepo(db).purgeExpired(at(TRASH_DAYS * DAY))).toBe(1)
    expect((await db.trash.toArray()).map((t) => t.title)).toEqual(['아직'])
  })

  it('최근에 지운 것부터 보인다', async () => {
    fresh()
    await db.trash.bulkAdd([
      { kind: 'todos', key: 1, title: '먼저', data: {}, deletedAt: DELETED },
      { kind: 'todos', key: 2, title: '나중', data: {}, deletedAt: at(DAY).toISOString() },
    ])
    expect((await createTrashRepo(db).list()).map((t) => t.title)).toEqual(['나중', '먼저'])
  })

  it('비우기 → 모두 사라진다', async () => {
    fresh()
    await db.trash.add({ kind: 'todos', key: 1, title: 'a', data: {}, deletedAt: DELETED })
    await createTrashRepo(db).empty()
    expect(await db.trash.count()).toBe(0)
  })

  it('전체 데이터 삭제 → 휴지통까지 비운다', async () => {
    fresh()
    await db.trash.add({ kind: 'todos', key: 1, title: 'a', data: {}, deletedAt: DELETED })
    await createBackupRepo(db).clearAll()
    expect(await db.trash.count()).toBe(0)
  })
})
