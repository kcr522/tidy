import { db as defaultDb, type TidyDB } from '../db/database'
import type { TrashItem, TrashKind } from '../db/types'
import { nowIso } from '../lib/date'
import { isTrashExpired, trashTitle } from '../lib/trash'

/** 휴지통: 지운 가계부 · 할 일 · 메모를 30일 동안 보관하고 되살린다 (사용자 요청 2026-11-29) */
export function createTrashRepo(database: TidyDB = defaultDb) {
  const table = (kind: TrashKind) => database[kind]

  return {
    /** 기록을 휴지통으로 옮긴다 (원래 테이블에서는 지운다). 없는 기록이면 아무것도 안 한다 */
    async moveToTrash(kind: TrashKind, key: number): Promise<void> {
      await database.transaction('rw', [table(kind), database.trash], async () => {
        const data = await table(kind).get(key)
        if (!data) return
        await database.trash.add({ kind, key, title: trashTitle(kind, data), data, deletedAt: nowIso() })
        await table(kind).delete(key)
      })
    },

    /** 최근에 지운 것부터 */
    async list(): Promise<TrashItem[]> {
      return database.trash.orderBy('deletedAt').reverse().toArray()
    },

    /** 되살린다: 원래 id 그대로 넣고 휴지통에서 뺀다 */
    async restore(id: number): Promise<TrashItem['kind'] | null> {
      return database.transaction('rw', [database.transactions, database.todos, database.memos, database.trash], async () => {
        const item = await database.trash.get(id)
        if (!item) return null
        await table(item.kind).put({ ...(item.data as object), id: item.key } as never)
        await database.trash.delete(id)
        return item.kind
      })
    },

    /** 하나를 영영 지운다 */
    async remove(id: number): Promise<void> {
      await database.trash.delete(id)
    },

    /** 휴지통 비우기 */
    async empty(): Promise<void> {
      await database.trash.clear()
    },

    /** 30일 지난 것을 영영 지운다 (앱을 켤 때). 지운 개수 */
    async purgeExpired(now: Date = new Date()): Promise<number> {
      const old = (await database.trash.toArray()).filter((t) => isTrashExpired(t.deletedAt, now)).map((t) => t.id!)
      if (old.length) await database.trash.bulkDelete(old)
      return old.length
    },
  }
}

export const trashRepo = createTrashRepo()
