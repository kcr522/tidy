import { useLiveQuery } from 'dexie-react-hooks'
import { BellRing, ChevronRight } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { nextAlarms, setNotifyPref, useNotifyPrefs, whenLabel, type NotifyKind } from '../../lib/notifyPrefs'
import { nextNotifyTimes, resurfaceAnchor, useResurfaceSettings } from '../../lib/scrap/resurface'
import { alarmPermission, requestAlarmPermission, type AlarmPermission } from '../../platform/alarms'
import { recurringRepo } from '../../repositories/recurringRepo'
import { savingsRepo } from '../../repositories/savingsRepo'
import { todoRepo } from '../../repositories/todoRepo'
import Button from '../common/Button'
import Switch from '../common/Switch'
import { useToast } from '../common/Toast'

const PERMISSION_TEXT: Record<AlarmPermission, string> = {
  granted: '알림이 허용돼 있어요',
  default: '아직 알림을 허용하지 않았어요',
  denied: '알림이 막혀 있어요. 폰(브라우저) 설정에서 Tidy 알림을 허용해 주세요',
  unsupported: '이 브라우저는 알림을 띄울 수 없어요. 앱 안 알림(토스트)으로만 알려 줘요',
}

/** 설정 > 알림: 할 일 · 적금 · 정기 지출 · 예산 · 스크랩 알림을 한곳에서 켜고 끄고, 다음 알림을 본다 (사용자 요청 2026-11-29) */
export default function NotifyCard() {
  const toast = useToast()
  const prefs = useNotifyPrefs()
  const [back, setBack] = useResurfaceSettings()
  const [perm, setPerm] = useState<AlarmPermission | null>(null)
  useEffect(() => {
    void alarmPermission().then(setPerm)
  }, [])

  const data = useLiveQuery(async () => ({ todos: await todoRepo.listAll(), plans: await savingsRepo.list(), rules: await recurringRepo.list() }), [])
  const [now] = useState(() => new Date())
  const next = data ? nextAlarms(data, now) : null
  const scrapNext = back.notify ? nextNotifyTimes(now, back, resurfaceAnchor(), 1)[0] : undefined

  async function ask() {
    const p = await requestAlarmPermission()
    setPerm(p)
    if (p === 'granted') toast('알림을 허용했어요')
  }

  async function toggleScrap() {
    if (back.notify) return setBack({ ...back, notify: false })
    const p = await requestAlarmPermission()
    setPerm(p)
    if (p === 'denied' || p === 'unsupported') return toast(PERMISSION_TEXT[p], 'error')
    setBack({ ...back, notify: true })
  }

  function toggle(kind: NotifyKind) {
    setNotifyPref(kind, !prefs[kind])
    if (prefs[kind]) toast('이 알림을 껐어요. 예약된 것도 모두 지웠어요')
  }

  const nextText = (n: { next: { at: Date; label: string } | null; count: number } | undefined, none: string) =>
    !n ? '' : n.next ? `다음: ${whenLabel(n.next.at, now)} · ${n.next.label}${n.count > 1 ? ` 외 ${n.count - 1}개` : ''}` : none

  return (
    <>
      <section className="card flex items-center gap-3 p-5">
        <span className={`flex size-10 shrink-0 items-center justify-center rounded-2xl ${perm === 'granted' ? 'bg-grad-soft text-brand-600' : 'bg-orange-50 text-orange-500'}`}>
          <BellRing className="size-5" aria-hidden />
        </span>
        <p className="min-w-0 flex-1 text-sm break-keep text-slate-600">{perm ? PERMISSION_TEXT[perm] : '알림 허용 상태를 확인하는 중…'}</p>
        {perm === 'default' && (
          <Button onClick={() => void ask()} className="min-h-10 shrink-0 px-4 text-sm">
            허용하기
          </Button>
        )}
      </section>

      <section className="card overflow-hidden">
        <h2 className="px-5 pt-5 pb-1 font-bold">알림 종류</h2>
        <p className="px-5 pb-2 text-sm text-slate-500">끄면 그 알림은 울리지 않고, 폰에 예약된 것도 지워요. 시간은 각 화면에서 정해요.</p>
        <Row title="할 일" desc={prefs.todo ? nextText(next?.todo, '시간을 정한 할 일이 없어요') : '꺼짐'} on={prefs.todo} onToggle={() => toggle('todo')} link={{ to: '/todos', label: '할 일에서 시간 정하기' }} />
        <Row title="적금 넣는 날" desc={prefs.savings ? nextText(next?.savings, '알림을 켠 적금이 없어요') : '꺼짐'} on={prefs.savings} onToggle={() => toggle('savings')} link={{ to: '/money', label: '가계부 › 적금에서 정하기' }} />
        <Row title="정기 지출 · 구독" desc={prefs.recurring ? nextText(next?.recurring, '미리 알림을 켠 정기 지출이 없어요') : '꺼짐'} on={prefs.recurring} onToggle={() => toggle('recurring')} link={{ to: '/money', label: '가계부 › 고정 금액에서 정하기' }} />
        <Row title="예산" desc={prefs.budget ? '이번 달 예산의 80%를 쓰거나 넘으면 알려 줘요' : '꺼짐'} on={prefs.budget} onToggle={() => toggle('budget')} />
        <Row
          title="안 본 스크랩"
          desc={back.notify ? (scrapNext ? `다음: ${whenLabel(scrapNext, now)}` : '켜짐') : '꺼짐'}
          on={back.notify}
          onToggle={() => void toggleScrap()}
          link={{ to: '/settings/scrap', label: '며칠마다 · 몇 시에 정하기' }}
        />
      </section>
    </>
  )
}

function Row({ title, desc, on, onToggle, link }: { title: string; desc: ReactNode; on: boolean; onToggle: () => void; link?: { to: string; label: string } }) {
  return (
    <div className="border-t border-slate-100 px-5 py-3 first-of-type:border-t-0">
      <div className="flex min-h-12 items-center gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-[15px] font-semibold text-slate-800">{title}</p>
          <p className={`text-xs break-keep ${on ? 'text-slate-500' : 'text-slate-400'}`}>{desc}</p>
        </div>
        <Switch on={on} onClick={onToggle} label={`${title} 알림`} />
      </div>
      {link && on && (
        <Link to={link.to} className="tap mt-1 inline-flex items-center gap-0.5 text-xs font-semibold text-brand-600">
          {link.label}
          <ChevronRight className="size-3.5" aria-hidden />
        </Link>
      )}
    </div>
  )
}
