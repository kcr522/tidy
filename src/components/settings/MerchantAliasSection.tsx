import { useLiveQuery } from 'dexie-react-hooks'
import { X } from 'lucide-react'
import { merchantAliasRepo } from '../../repositories/merchantAliasRepo'
import { useToast } from '../common/Toast'

/** 설정 > 결제 알림 기록: 알려 준 가게 이름 목록 (하나도 없으면 안 보인다) */
export default function MerchantAliasSection() {
  const toast = useToast()
  const aliases = useLiveQuery(() => merchantAliasRepo.list(), [])
  if (!aliases || aliases.length === 0) return null
  return (
    <section className="card overflow-hidden">
      <h2 className="px-5 pt-5 pb-1 font-bold">알려 준 가게 이름</h2>
      <p className="px-5 pb-3 text-sm text-slate-500">카드사에 왼쪽 이름으로 찍히면 오른쪽 가게로 보여 줘요.</p>
      <ul className="divide-y divide-slate-100">
        {aliases.map((a) => (
          <li key={a.raw} className="flex items-center gap-2 px-5 py-2.5 text-[15px]">
            <span className="min-w-0 flex-1 truncate text-slate-400">{a.original}</span>
            <span className="text-slate-300" aria-hidden>
              →
            </span>
            <span className="min-w-0 flex-1 truncate font-semibold text-slate-800">{a.name}</span>
            <button
              type="button"
              onClick={() => merchantAliasRepo.remove(a.raw).then(() => toast('지웠어요. 이미 바꾼 내역은 그대로예요'))}
              className="tap rounded-full p-2 text-slate-400 hover:bg-slate-100"
              aria-label={`${a.original} → ${a.name} 지우기`}
            >
              <X className="size-4" aria-hidden />
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}
