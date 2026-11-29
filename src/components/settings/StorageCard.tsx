import { ChevronRight, HardDrive, RefreshCw } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { db } from '../../db/database'
import { customPhotoBytes } from '../../lib/customPhotos'
import { isNativeApp } from '../../platform/native'
import { SECTION_LABEL, buildReport, formatBytes, type StorageReport, type StorageSection } from '../../lib/storageUsage'

const SECTION_COLOR: Record<StorageSection, string> = {
  diary: '#ff8db8',
  memo: '#2bb673',
  scrap: '#9686ff',
  calendar: '#f5a524',
  todo: '#34d3b0',
  money: '#38a9f5',
  trash: '#8b95a1',
  photos: '#ff8a5b',
}

/** 설정 > 저장 공간: 구역별로 얼마나 쓰는지, 큰 것부터 보고 그 자리로 가서 정리한다 (사용자 요청 2026-11-29) */
export default function StorageCard() {
  const [report, setReport] = useState<StorageReport | null>(null)
  const [device, setDevice] = useState<{ usage: number; quota: number } | null>(null)
  const [busy, setBusy] = useState(true)

  const count = useCallback(async () => {
    try {
      const tables: Record<string, Record<string, unknown>[]> = {}
      for (const t of db.tables) tables[t.name] = (await t.toArray()) as Record<string, unknown>[]
      setReport(buildReport(tables, await customPhotoBytes()))
      const est = await navigator.storage?.estimate?.()
      if (est?.quota) setDevice({ usage: est.usage ?? 0, quota: est.quota })
    } finally {
      setBusy(false)
    }
  }, [])

  useEffect(() => {
    void count()
  }, [count])

  return (
    <>
      <section className="card p-5">
        <div className="mb-4 flex items-center gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-grad-soft text-brand-600">
            <HardDrive className="size-5" aria-hidden />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm text-slate-500">Tidy 기록이 차지하는 공간</p>
            <p className="text-2xl font-extrabold">{report ? formatBytes(report.total) : '세는 중…'}</p>
          </div>
          <button type="button" onClick={() => {
              setBusy(true)
              void count()
            }} disabled={busy} className="tap rounded-full p-2 text-slate-500 disabled:opacity-40" aria-label="다시 세기">
            <RefreshCw className={`size-5 ${busy ? 'animate-spin' : ''}`} aria-hidden />
          </button>
        </div>
        {report && report.total > 0 && (
          <>
            <div className="mb-4 flex h-3 overflow-hidden rounded-full bg-slate-100" aria-hidden>
              {report.sections.map((s) => (
                <span key={s.section} style={{ width: `${(s.bytes / report.total) * 100}%`, background: SECTION_COLOR[s.section] }} />
              ))}
            </div>
            <ul className="space-y-2">
              {report.sections.map((s) => (
                <li key={s.section} className="flex items-center gap-2 text-sm">
                  <span className="size-2.5 shrink-0 rounded-full" style={{ background: SECTION_COLOR[s.section] }} aria-hidden />
                  <span className="flex-1 text-slate-700">{SECTION_LABEL[s.section]}</span>
                  <span className="font-semibold text-slate-800">{formatBytes(s.bytes)}</span>
                  <span className="w-10 text-right text-xs text-slate-400">{Math.round((s.bytes / report.total) * 100)}%</span>
                </li>
              ))}
            </ul>
          </>
        )}
        {device && (
          <p className="mt-4 border-t border-slate-100 pt-3 text-xs break-keep text-slate-400">
            이 {isNativeApp() ? '폰 앱' : '브라우저'}에서 Tidy가 쓸 수 있는 공간은 약 {formatBytes(device.quota)}이에요. 사진은 작게 줄여서 넣어요.
          </p>
        )}
      </section>

      <section className="card overflow-hidden">
        <h2 className="px-5 pt-5 pb-1 font-bold">큰 것부터</h2>
        <p className="px-5 pb-3 text-sm break-keep text-slate-500">사진 · 파일이 많이 든 기록이에요. 누르면 그 자리로 가서 필요 없는 사진을 지울 수 있어요.</p>
        {!report ? null : report.biggest.length === 0 ? (
          <p className="border-t border-slate-100 px-5 py-6 text-center text-sm text-slate-400">100KB가 넘는 기록이 없어요. 아직 넉넉해요</p>
        ) : (
          <ul>
            {report.biggest.map((b, i) => (
              <li key={`${b.section}-${i}`} className="border-t border-slate-100">
                <Link to={b.to} state={b.state} className="tap flex items-center gap-3 px-5 py-3 hover:bg-slate-50">
                  <span className="size-2.5 shrink-0 rounded-full" style={{ background: SECTION_COLOR[b.section] }} aria-hidden />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[15px] font-semibold text-slate-800">{b.title}</span>
                    <span className="text-xs text-slate-400">{SECTION_LABEL[b.section]}</span>
                  </span>
                  <span className="shrink-0 text-sm font-bold text-slate-700">{formatBytes(b.bytes)}</span>
                  <ChevronRight className="size-4 shrink-0 text-slate-300" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  )
}
