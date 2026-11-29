import { ChevronRight, ShieldCheck } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useIsAdmin } from '../../hooks/useIsAdmin'

/** 설정 > 관리자 페이지 (서버가 관리자라고 답한 계정에만 보인다) */
export default function AdminCard() {
  const admin = useIsAdmin()
  if (!admin) return null
  return (
    <Link to="/admin" className="card tap flex items-center gap-3 p-5">
      <ShieldCheck className="size-5 shrink-0 text-brand-600" aria-hidden />
      <div className="min-w-0 flex-1">
        <h2 className="font-bold">관리자 페이지</h2>
        <p className="text-sm text-slate-500">사용자 목록 · AI 사용량 · 서버 버전</p>
      </div>
      <ChevronRight className="size-5 text-slate-400" aria-hidden />
    </Link>
  )
}
