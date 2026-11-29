import { ALL_TABS, saveStartTab, useStartTab } from '../../lib/navTabs'
import { useToast } from '../common/Toast'
import { TAB_ICONS } from '../layout/navItems'

/** 설정 > 처음 열리는 화면: 앱을 켜면 대시보드 대신 고른 화면이 바로 열린다 (사용자 요청 2026-11-29) */
export default function StartTabCard() {
  const toast = useToast()
  const start = useStartTab()
  return (
    <section className="card p-5">
      <h2 className="font-bold">처음 열리는 화면</h2>
      <p className="mb-4 text-sm break-keep text-slate-500">앱을 켜면 이 화면이 바로 열려요. 위젯이나 알림으로 열 때는 그 화면이 열려요.</p>
      <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="처음 열리는 화면">
        {ALL_TABS.map((t) => {
          const Icon = TAB_ICONS[t.id]
          const on = start === t.id
          return (
            <button
              key={t.id}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => {
                saveStartTab(t.id)
                toast(`이제 앱을 켜면 ${t.label}이(가) 열려요`)
              }}
              className={`tap flex flex-col items-center gap-1.5 rounded-2xl px-2 py-3 text-sm font-semibold transition-colors ${on ? 'bg-grad on-grad shadow-float' : 'bg-slate-50 text-slate-600 hover:bg-slate-100'}`}
            >
              <Icon className="size-5" aria-hidden />
              {t.label}
            </button>
          )
        })}
      </div>
    </section>
  )
}
