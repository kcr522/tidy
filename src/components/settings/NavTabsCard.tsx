import { ArrowDown, ArrowUp, RotateCcw } from 'lucide-react'
import { ALL_TABS, MAX_TABS, moveTab, saveTabPrefs, toggleTab, useTabPrefs, type TabId } from '../../lib/navTabs'
import Switch from '../common/Switch'
import { useToast } from '../common/Toast'
import { TAB_ICONS } from '../layout/navItems'

const labelOf = (id: TabId) => ALL_TABS.find((t) => t.id === id)!.label

/** 설정 > 메뉴: 폰 아래 탭 · 컴퓨터 왼쪽 메뉴에 보일 것을 고르고 순서를 바꾼다 (사용자 요청 2026-11-29) */
export default function NavTabsCard() {
  const toast = useToast()
  const prefs = useTabPrefs()
  const count = prefs.order.length - prefs.hidden.length

  function toggle(id: TabId) {
    const r = toggleTab(prefs, id)
    if (r.error) return toast(r.error, 'error')
    saveTabPrefs(r.prefs)
  }

  return (
    <section className="card overflow-hidden">
      <div className="flex items-start gap-3 px-5 pt-5 pb-2">
        <div className="min-w-0 flex-1">
          <h2 className="font-bold">메뉴 고르기 · 순서</h2>
          <p className="text-sm break-keep text-slate-500">
            폰 아래 탭과 컴퓨터 왼쪽 메뉴에 보일 것을 켜고, 화살표로 순서를 바꿔요. 아래 탭에는 {MAX_TABS}개까지 들어가요 (지금 {count}개).
          </p>
        </div>
        <button type="button" onClick={() => saveTabPrefs(null)} className="tap flex shrink-0 items-center gap-1 rounded-full bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-600">
          <RotateCcw className="size-3.5" aria-hidden />
          처음대로
        </button>
      </div>
      <ul>
        {prefs.order.map((id, i) => {
          const Icon = TAB_ICONS[id]
          const on = !prefs.hidden.includes(id)
          return (
            <li key={id} className="flex items-center gap-2 border-t border-slate-100 px-5 py-2.5">
              <span className={`flex size-9 shrink-0 items-center justify-center rounded-full ${on ? 'bg-grad-soft text-brand-600' : 'bg-slate-100 text-slate-400'}`}>
                <Icon className="size-[18px]" aria-hidden />
              </span>
              <span className={`min-w-0 flex-1 text-[15px] font-semibold ${on ? 'text-slate-800' : 'text-slate-400'}`}>{labelOf(id)}</span>
              <button type="button" disabled={i === 0} onClick={() => saveTabPrefs(moveTab(prefs, id, -1))} className="tap rounded-full p-2 text-slate-500 disabled:opacity-25" aria-label={`${labelOf(id)} 위로`}>
                <ArrowUp className="size-4" aria-hidden />
              </button>
              <button type="button" disabled={i === prefs.order.length - 1} onClick={() => saveTabPrefs(moveTab(prefs, id, 1))} className="tap rounded-full p-2 text-slate-500 disabled:opacity-25" aria-label={`${labelOf(id)} 아래로`}>
                <ArrowDown className="size-4" aria-hidden />
              </button>
              <Switch on={on} onClick={() => toggle(id)} label={`${labelOf(id)} 메뉴에 보이기`} />
            </li>
          )
        })}
      </ul>
      <p className="border-t border-slate-100 px-5 py-3 text-xs text-slate-400">설정은 언제나 있어요. 폰은 위쪽 톱니바퀴, 컴퓨터는 메뉴 맨 아래.</p>
    </section>
  )
}
