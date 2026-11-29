import { Bell, BookOpen, Bot, Bookmark, CalendarDays, ChevronLeft, CloudUpload, CreditCard, DoorOpen, DownloadCloud, Footprints, HardDrive, LayoutGrid, Lock, PanelBottom, Palette, Search, ShieldCheck, Trash2, Type, UserRound, X, type LucideIcon } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import PageHeader from '../components/common/PageHeader'
import AccountCard from '../components/settings/AccountCard'
import AiSettingsSection from '../components/settings/AiSettingsSection'
import AppLockCard from '../components/settings/AppLockCard'
import AppUpdateCard from '../components/settings/AppUpdateCard'
import AutoBackupCard from '../components/settings/AutoBackupCard'
import BackupDataSection from '../components/settings/BackupDataSection'
import CustomizeCard from '../components/settings/CustomizeCard'
import DeviceCalendarCard from '../components/settings/DeviceCalendarCard'
import FontCard from '../components/settings/FontCard'
import GoogleCalendarCard from '../components/settings/GoogleCalendarCard'
import NavTabsCard from '../components/settings/NavTabsCard'
import StartTabCard from '../components/settings/StartTabCard'
import TrashCard from '../components/settings/TrashCard'
import StorageCard from '../components/settings/StorageCard'
import NotifyCard from '../components/settings/NotifyCard'
import MerchantAliasSection from '../components/settings/MerchantAliasSection'
import PayNotifyCard from '../components/settings/PayNotifyCard'
import RouteTrackCard from '../components/settings/RouteTrackCard'
import ScrapSettingsSection from '../components/settings/ScrapSettingsSection'
import WidgetCard from '../components/settings/WidgetCard'
import { useAccount } from '../hooks/useAccount'
import { useIsAdmin } from '../hooks/useIsAdmin'
import { openGuide } from '../lib/guide'
import { SETTINGS_GROUPS, filterSettings, isSettingsSection, settingsTitle, type SettingsMenuItem, type SettingsSectionId } from '../lib/settingsMenu'

/** 줄마다 동그란 색 아이콘 (갤럭시 설정처럼) */
const ICONS: Record<SettingsMenuItem['id'], { icon: LucideIcon; color: string }> = {
  account: { icon: UserRound, color: 'bg-sky-500' },
  guide: { icon: BookOpen, color: 'bg-emerald-500' },
  customize: { icon: Palette, color: 'bg-pink-500' },
  font: { icon: Type, color: 'bg-violet-500' },
  tabs: { icon: PanelBottom, color: 'bg-rose-500' },
  start: { icon: DoorOpen, color: 'bg-emerald-600' },
  widget: { icon: LayoutGrid, color: 'bg-indigo-500' },
  notify: { icon: Bell, color: 'bg-orange-500' },
  lock: { icon: Lock, color: 'bg-blue-500' },
  trash: { icon: Trash2, color: 'bg-slate-500' },
  storage: { icon: HardDrive, color: 'bg-yellow-500' },
  backup: { icon: CloudUpload, color: 'bg-cyan-500' },
  pay: { icon: CreditCard, color: 'bg-amber-500' },
  route: { icon: Footprints, color: 'bg-lime-500' },
  google: { icon: CalendarDays, color: 'bg-blue-600' },
  samsung: { icon: CalendarDays, color: 'bg-sky-600' },
  ai: { icon: Bot, color: 'bg-purple-500' },
  scrap: { icon: Bookmark, color: 'bg-fuchsia-500' },
  update: { icon: DownloadCloud, color: 'bg-teal-500' },
  admin: { icon: ShieldCheck, color: 'bg-slate-600' },
}

/**
 * 설정: 첫 화면은 갤럭시 설정처럼 둥근 카드에 묶인 목록이고, 줄을 누르면 /settings/<항목> 화면으로 들어간다 (사용자 요청 2026-11-29).
 * 넓은 화면(lg 이상)은 왼쪽 목록 + 오른쪽 내용 두 칸으로 보여 준다.
 */
export default function SettingsPage() {
  const params = useParams()
  const section = isSettingsSection(params.section) ? params.section : null

  // 다른 항목으로 들어가면 맨 위부터 보이게
  useEffect(() => {
    if (!section) return
    window.scrollTo(0, 0)
  }, [section])

  return (
    <div className="lg:grid lg:grid-cols-[19rem_minmax(0,1fr)] lg:items-start lg:gap-8">
      <div className={`${section ? 'hidden lg:block' : ''} lg:sticky lg:top-6`}>
        <SettingsMenu current={section ?? 'account'} />
      </div>
      <div className={section ? '' : 'hidden lg:block'}>
        <SectionPage id={section ?? 'account'} />
      </div>
    </div>
  )
}

function SettingsMenu({ current }: { current: SettingsSectionId }) {
  const admin = useIsAdmin()
  const [query, setQuery] = useState('')
  const groups = SETTINGS_GROUPS.map((g) => g.filter((it) => it.id !== 'admin' || admin)).filter((g) => g.length > 0)
  const found = filterSettings(query, groups)

  return (
    <>
      <PageHeader title="설정" />
      <div className="space-y-4">
        <ProfileCard active={current === 'account'} />

        <label className="flex items-center gap-2 rounded-full bg-white px-4 py-2.5 shadow-card">
          <Search className="size-5 shrink-0 text-slate-400" aria-hidden />
          <span className="sr-only">설정 검색</span>
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="검색" className="min-w-0 flex-1 bg-transparent text-[15px] outline-none placeholder:text-slate-400" />
          {query && (
            <button type="button" onClick={() => setQuery('')} className="tap rounded-full p-1 text-slate-400" aria-label="검색어 지우기">
              <X className="size-4" aria-hidden />
            </button>
          )}
        </label>

        {query.trim() ? (
          found.length > 0 ? (
            <MenuGroup items={found} current={current} />
          ) : (
            <p className="py-6 text-center text-sm text-slate-400">찾는 설정이 없어요</p>
          )
        ) : (
          groups.map((g) => <MenuGroup key={g[0].id} items={g} current={current} />)
        )}

        <p className="text-center text-xs text-slate-400">Tidy v{__APP_VERSION__}</p>
      </div>
    </>
  )
}

/** 맨 위 카드: 이름(또는 로그인 안 함) + 백업 바로 가기 + 사진 */
function ProfileCard({ active }: { active: boolean }) {
  const { user } = useAccount()
  return (
    <section className={`card relative flex items-center gap-4 p-5 ${active ? 'lg:ring-2 lg:ring-brand-500/40' : ''}`}>
      <div className="min-w-0 flex-1">
        <Link to="/settings/account" className="block after:absolute after:inset-0 after:rounded-3xl" aria-label="계정 설정">
          <p className="truncate text-xl font-bold text-slate-900">{user ? user.name : '로그인하지 않음'}</p>
          <p className="truncate text-sm text-slate-500">{user ? user.email : '눌러서 구글로 로그인'}</p>
        </Link>
        <div className="my-2.5 border-t-2 border-dotted border-slate-200" />
        <Link to="/settings/backup" className="relative z-10 text-sm font-semibold text-brand-600">
          백업으로 데이터 보호
        </Link>
      </div>
      {user?.photo ? (
        <img src={user.photo} alt="" referrerPolicy="no-referrer" className="size-16 shrink-0 rounded-full object-cover" />
      ) : (
        <span className="flex size-16 shrink-0 items-center justify-center rounded-full bg-grad-soft text-brand-600">
          <UserRound className="size-8" aria-hidden />
        </span>
      )}
    </section>
  )
}

function MenuGroup({ items, current }: { items: SettingsMenuItem[]; current: SettingsSectionId }) {
  return (
    <ul className="card overflow-hidden py-1.5">
      {items.map((it, i) => (
        <li key={it.id}>
          <MenuRow item={it} active={it.id === current} divider={i > 0} />
        </li>
      ))}
    </ul>
  )
}

function MenuRow({ item, active, divider }: { item: SettingsMenuItem; active: boolean; divider: boolean }) {
  const { icon: Icon, color } = ICONS[item.id]
  const inner = (
    <>
      <span className={`flex size-9 shrink-0 items-center justify-center rounded-full text-white ${color}`}>
        <Icon className="size-[18px]" aria-hidden />
      </span>
      <span className={`flex min-h-12 flex-1 items-center text-[17px] font-medium text-slate-800 ${divider ? 'border-t border-slate-100' : ''}`}>{item.title}</span>
    </>
  )
  const cls = `tap flex w-full items-center gap-4 px-5 text-left transition-colors hover:bg-slate-50 ${active ? 'lg:bg-brand-50' : ''}`
  if (item.id === 'guide')
    return (
      <button type="button" onClick={openGuide} className={cls}>
        {inner}
      </button>
    )
  return (
    <Link to={item.id === 'admin' ? '/admin' : `/settings/${item.id}`} className={cls} aria-current={active ? 'page' : undefined}>
      {inner}
    </Link>
  )
}

/** 항목 화면: 폰은 맨 위에 ‹ 설정 돌아가기, 넓은 화면은 오른쪽 칸 */
function SectionPage({ id }: { id: SettingsSectionId }) {
  const navigate = useNavigate()
  return (
    <section aria-label={settingsTitle(id)}>
      <div className="mb-4 flex items-center gap-1 lg:hidden">
        <button type="button" onClick={() => navigate('/settings')} className="tap -ml-2 flex items-center rounded-full p-1.5 text-slate-600" aria-label="설정으로 돌아가기">
          <ChevronLeft className="size-6" aria-hidden />
        </button>
        <h1 className="text-[22px] font-extrabold tracking-tight">{settingsTitle(id)}</h1>
      </div>
      <div className="space-y-4 lg:pt-[3.75rem]">{SECTIONS[id]()}</div>
    </section>
  )
}

const SECTIONS: Record<SettingsSectionId, () => ReactNode> = {
  account: () => (
    <>
      <SyncNote />
      <AccountCard />
    </>
  ),
  customize: () => <CustomizeCard />,
  font: () => <FontCard />,
  tabs: () => <NavTabsCard />,
  start: () => <StartTabCard />,
  widget: () => <WidgetCard />,
  notify: () => <NotifyCard />,
  lock: () => <AppLockCard />,
  trash: () => <TrashCard />,
  storage: () => <StorageCard />,
  backup: () => (
    <>
      <AutoBackupCard />
      <BackupDataSection />
    </>
  ),
  pay: () => (
    <>
      <PayNotifyCard />
      <MerchantAliasSection />
    </>
  ),
  route: () => <RouteTrackCard />,
  google: () => <GoogleCalendarCard />,
  samsung: () => <DeviceCalendarCard />,
  ai: () => <AiSettingsSection />,
  scrap: () => <ScrapSettingsSection />,
  update: () => <AppUpdateCard />,
}

function SyncNote() {
  const account = useAccount()
  return (
    <section className="flex items-start gap-3 rounded-3xl bg-brand-50 p-5 text-sm text-brand-700">
      <ShieldCheck className="mt-0.5 size-5 shrink-0" aria-hidden />
      <p className="break-keep">
        {account.user ? '구글 계정에 로그인돼 있어서 기록이 클라우드에도 저장되고, 같은 계정의 다른 기기와 맞춰져요.' : '데이터는 이 기기에만 저장돼요. 기기를 바꾸기 전에 꼭 백업하거나 구글로 로그인하세요.'}
      </p>
    </section>
  )
}
