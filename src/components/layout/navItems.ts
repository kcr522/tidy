import { BarChart3, BookHeart, Bookmark, CalendarDays, Footprints, House, ListChecks, NotebookPen, Settings, Wallet, type LucideIcon } from 'lucide-react'
import { useMemo } from 'react'
import { useTabPrefs, visibleTabs, type TabId } from '../../lib/navTabs'

export interface NavItem {
  to: string
  label: string
  icon: LucideIcon
}

export const TAB_ICONS: Record<TabId, LucideIcon> = {
  dashboard: House,
  money: Wallet,
  todos: ListChecks,
  diary: BookHeart,
  calendar: CalendarDays,
  scraps: Bookmark,
  // 메모는 처음엔 숨김 (사용자 요청 2026-11-18: 메모 기능은 일기 시간별 칸으로 옮겼다). 설정 > 메뉴에서 다시 켤 수 있다
  memo: NotebookPen,
  report: BarChart3,
  route: Footprints,
}

export const SETTINGS_ITEM: NavItem = { to: '/settings', label: '설정', icon: Settings }

/** 보이는 메뉴 (설정 > 메뉴에서 고르고 순서를 바꾼다). 폰 아래 탭에는 설정이 빠지고 위쪽 톱니바퀴로 간다 */
export function useNavItems(): NavItem[] {
  const prefs = useTabPrefs()
  return useMemo(() => visibleTabs(prefs).map((t) => ({ to: t.to, label: t.label, icon: TAB_ICONS[t.id] })), [prefs])
}
