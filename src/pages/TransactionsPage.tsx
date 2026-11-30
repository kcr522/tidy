import { useLiveQuery } from 'dexie-react-hooks'
import { BellRing, CalendarDays, Camera, ChevronRight, List, Menu, PiggyBank, Plus, X } from 'lucide-react'
import { Fragment, useEffect, useMemo, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import Button from '../components/common/Button'
import ConfirmDialog from '../components/common/ConfirmDialog'
import EmptyState from '../components/common/EmptyState'
import Modal from '../components/common/Modal'
import PageHeader from '../components/common/PageHeader'
import { useToast } from '../components/common/Toast'
import BankCapture from '../components/transactions/BankCapture'
import MealCapture from '../components/transactions/MealCapture'
import PayNotifyReview from '../components/transactions/PayNotifyReview'
import PayNotifyGuide from '../components/payNotify/PayNotifyGuide'
import MoneyCalendar from '../components/transactions/MoneyCalendar'
import MonthSummary from '../components/transactions/MonthSummary'
import SavingsManager from '../components/transactions/SavingsManager'
import TransactionDetail from '../components/transactions/TransactionDetail'
import TransactionForm from '../components/transactions/TransactionForm'
import TransactionList from '../components/transactions/TransactionList'
import MoneyMenu, { type MenuView } from '../components/transactions/insights/MoneyMenu'
import { onMoneyMenu } from '../lib/moneyMenuSignal'
import BudgetStrip from '../components/budget/BudgetStrip'
import type { Transaction } from '../db/types'
import { usePayNotify } from '../hooks/usePayNotify'
import { useToday } from '../hooks/useToday'
import { isSaving } from '../lib/categories'
import { CategoryIcon, MethodIcon, useCategories } from '../components/common/MoneyIcon'
import AddCategorySheet from '../components/categories/AddCategorySheet'
import { payMethodRepo } from '../repositories/payMethodRepo'
import { dayTitle } from '../lib/calendar'
import { formatWon } from '../lib/format'
import { accountTotals, categoriesUsed, filterByAccount, filterByCategory, monthSummary } from '../lib/summary'
import { transactionRepo, type TransactionInput } from '../repositories/transactionRepo'

type Editor = { mode: 'add'; date?: string; draft?: TransactionInput } | { mode: 'view'; item: Transaction } | { mode: 'edit'; item: Transaction } | null
type FilterBy = 'category' | 'account'
type View = 'list' | 'calendar'
const VIEW_KEY = 'tidy:money-view'
const PAY_PROMO_KEY = 'tidy:pay-notify-promo-closed'

function promoClosed(): boolean {
  try {
    return localStorage.getItem(PAY_PROMO_KEY) === '1'
  } catch {
    return false
  }
}

function loadView(): View {
  try {
    return localStorage.getItem(VIEW_KEY) === 'calendar' ? 'calendar' : 'list'
  } catch {
    return 'list'
  }
}

/** 가계부 화면 (spec US1) */
export default function TransactionsPage() {
  // 이번 달: 자정이나 월이 바뀌면 다시 계산된다
  const today = useToday()
  const [thisYear, thisMonthNum] = today.split('-').map(Number)
  const thisMonth = useMemo(() => ({ year: thisYear, month: thisMonthNum }), [thisYear, thisMonthNum])
  const location = useLocation()
  // 캘린더의 "금액" 버튼: 이 화면의 금액 달력을 그 날짜로 연다
  const jump = (location.state as { view?: string; date?: string } | null)?.view === 'calendar' ? ((location.state as { date?: string }).date ?? today) : null
  const [ym, setYm] = useState(() => (jump ? { year: Number(jump.slice(0, 4)), month: Number(jump.slice(5, 7)) } : thisMonth))
  const [category, setCategory] = useState<string | null>(null)
  const [filterBy, setFilterBy] = useState<FilterBy>('category')
  const [account, setAccount] = useState<string | null>(null)
  const [editor, setEditor] = useState<Editor>(null)
  const [showMenu, setShowMenu] = useState<MenuView | null>(null)
  // 폰 위쪽 톱니바퀴 옆 ⋮ 를 누르면 메뉴를 연다
  useEffect(() => onMoneyMenu(() => setShowMenu('menu')), [])
  const [showMeal, setShowMeal] = useState(false)
  // 📷: 무엇으로 기록할지 고르기 → 은행·카드 캡처 / 음식 사진
  const [photoMenu, setPhotoMenu] = useState(false)
  const [showBank, setShowBank] = useState(false)
  const [showSavings, setShowSavings] = useState(false)
  const [showAddCategory, setShowAddCategory] = useState(false)
  const [deleting, setDeleting] = useState<Transaction | null>(null)
  const [view, setViewState] = useState<View>(() => (jump ? 'calendar' : loadView()))
  const [selected, setSelected] = useState(jump ?? today)
  const toast = useToast()
  const navigate = useNavigate()
  // 결제 알림 → 가계부 (갤럭시 앱): 모인 알림 확인 화면, 켜는 방법 안내
  const pay = usePayNotify()
  const [showPay, setShowPay] = useState(false)
  const [showPayGuide, setShowPayGuide] = useState(false)
  const [promoHidden, setPromoHidden] = useState(promoClosed)
  // "가계부에 기록할까요?" 알림을 눌러 들어오면 바로 확인 화면
  useEffect(() => {
    if (!(location.state as { payNotify?: boolean } | null)?.payNotify) return
    navigate(location.pathname, { replace: true, state: null })
    pay.refresh()
    setShowPay(true)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.key])
  function closePromo() {
    setPromoHidden(true)
    try {
      localStorage.setItem(PAY_PROMO_KEY, '1')
    } catch {
      /* 저장 못 해도 지금은 숨긴다 */
    }
  }
  useEffect(() => {
    if (jump) navigate(location.pathname, { replace: true, state: null })
    // 처음 한 번만
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  // AI 대화창의 "내가 등록할게": 찾은 내역을 하나씩 채워서 추가 창을 연다
  const [queue, setQueue] = useState<TransactionInput[]>(() => (location.state as { drafts?: TransactionInput[] } | null)?.drafts ?? [])
  useEffect(() => {
    if (!queue.length) return
    navigate(location.pathname, { replace: true, state: null })
    openDraft(queue[0])
    // 처음 한 번만
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  function openDraft(d: TransactionInput) {
    const [y, m] = d.date.split('-').map(Number)
    setYm({ year: y, month: m })
    setSelected(d.date)
    setEditor({ mode: 'add', draft: d })
  }
  /** 추가 창을 닫거나 저장하면 다음 내역으로 */
  function nextDraft() {
    const rest = queue.slice(1)
    setQueue(rest)
    if (rest.length) openDraft(rest[0])
    else setEditor(null)
  }
  const closeEditor = () => (editor?.mode === 'add' && editor.draft ? nextDraft() : setEditor(null))

  function setView(v: View) {
    setViewState(v)
    try {
      localStorage.setItem(VIEW_KEY, v)
    } catch {
      /* 저장 못 해도 화면은 바뀐다 */
    }
  }

  const monthItems = useLiveQuery(() => transactionRepo.listByMonth(ym.year, ym.month), [ym.year, ym.month])
  // 저축은 가계부 첫 화면(목록 · 달력 · 필터)에 보이지 않고, 🐷 저금통을 눌러야 보인다 (사용자 요청 2026-11-23)
  const items = useMemo(() => monthItems?.filter((t) => !isSaving(t)), [monthItems])
  const used = useMemo(() => categoriesUsed(items ?? []), [items])
  // 내가 만든 카테고리는 이번 달 내역이 없어도 카테고리별에 보인다
  const expenseCats = useCategories('EXPENSE')
  const incomeCats = useCategories('INCOME')
  const mine = useMemo(() => [...expenseCats, ...incomeCats].filter((c) => !c.builtIn).map((c) => c.name), [expenseCats, incomeCats])
  const accounts = useMemo(() => accountTotals(items ?? []), [items])
  const methods = useLiveQuery(() => payMethodRepo.list(), [])
  const filtered = useMemo(
    () => (items ? (filterBy === 'category' ? filterByCategory(items, category) : filterByAccount(items, account)) : undefined),
    [items, filterBy, category, account],
  )
  const filterName = filterBy === 'category' ? category : account

  function changeFilterBy(next: FilterBy) {
    setFilterBy(next)
    setCategory(null)
    setAccount(null)
  }
  // 필터를 고르면 위쪽 합계도 그 카테고리 기준 (US6 시나리오 2)
  // 잔액은 저축으로 빠진 돈까지 빼고 센다 (저축 칸은 보이지 않아도)
  const summary = useMemo(() => {
    const saved = filterBy === 'account' ? filterByAccount(monthItems ?? [], account).filter(isSaving) : category === null ? (monthItems ?? []).filter(isSaving) : []
    return monthSummary([...(filtered ?? []), ...saved])
  }, [filtered, monthItems, filterBy, category, account])
  const chips = [...new Set([...used, ...mine, ...(category !== null ? [category] : [])])]

  const moveMonth = (delta: number) => {
    const d = new Date(ym.year, ym.month - 1 + delta, 1)
    const next = { year: d.getFullYear(), month: d.getMonth() + 1 }
    setYm(next)
    // 달력에서 고른 날도 그 달로 (이번 달이면 오늘, 아니면 1일)
    const key = `${next.year}-${String(next.month).padStart(2, '0')}`
    setSelected(today.startsWith(key) ? today : `${key}-01`)
  }
  const monthKey = `${ym.year}-${String(ym.month).padStart(2, '0')}`
  const dayItems = useMemo(() => (filtered ?? []).filter((t) => t.date === selected), [filtered, selected])
  const isThisMonth = ym.year === thisMonth.year && ym.month === thisMonth.month

  async function saveMeal(input: TransactionInput) {
    try {
      await transactionRepo.add(input)
      toast('음식 사진으로 기록했어요')
      setShowMeal(false)
      const [y, m] = input.date.split('-').map(Number)
      if (y !== ym.year || m !== ym.month) setYm({ year: y, month: m })
    } catch {
      toast('저장하지 못했어요. 다시 시도해 주세요', 'error')
    }
  }

  async function save(input: TransactionInput) {
    try {
      if (editor?.mode === 'edit' && editor.item.id != null) {
        await transactionRepo.update(editor.item.id, input)
        toast('수정했어요')
      } else {
        await transactionRepo.add(input)
        toast('저장했어요')
      }
      closeEditor()
      // 다른 달 날짜로 저장했으면 그 달로 이동해서 보여 준다
      const [y, m] = input.date.split('-').map(Number)
      if (y !== ym.year || m !== ym.month) setYm({ year: y, month: m })
    } catch {
      // 입력 내용은 그대로 둔다 (Edge Cases: 저장 실패)
      toast('저장하지 못했어요. 다시 시도해 주세요', 'error')
    }
  }

  async function resolve(item: Transaction, name: string, remember: boolean) {
    if (item.id == null) return
    try {
      const n = await transactionRepo.resolveMerchant(item.id, name, remember)
      toast(n > 1 ? `같은 이름의 내역 ${n}개를 '${name}'(으)로 바꿨어요` : `'${name}'(으)로 바꿨어요`)
      setEditor(null)
    } catch {
      toast('바꾸지 못했어요. 다시 시도해 주세요', 'error')
    }
  }

  async function confirmDelete() {
    if (deleting?.id == null) return
    try {
      await transactionRepo.remove(deleting.id)
      toast('삭제했어요')
    } catch {
      toast('삭제하지 못했어요. 다시 시도해 주세요', 'error')
    }
    setDeleting(null)
    setEditor(null)
  }

  // 예산 · 필터: 목록에서는 위에, 달력에서는 달력 아래에 둔다 (달력이 바로 보이게)
  const budgetAndFilters = (
    <>
      <BudgetStrip year={ym.year} month={ym.month} today={today} onOpen={() => setShowMenu('budget')} />

      {items !== undefined && (items.length > 0 || mine.length > 0) && (
        <div className="mb-4 space-y-2.5">
          <div className="flex gap-1 rounded-2xl bg-slate-200/70 p-1 md:max-w-xs" role="radiogroup" aria-label="모아 보기 기준">
            {(
              [
                ['category', '카테고리별'],
                ['account', '카드 · 계좌별'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                role="radio"
                aria-checked={filterBy === key}
                onClick={() => changeFilterBy(key)}
                className={`min-h-10 flex-1 rounded-xl text-sm font-semibold ${filterBy === key ? 'bg-white text-slate-900 shadow-card' : 'text-slate-500'}`}
              >
                {label}
              </button>
            ))}
          </div>
          <div
            className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 md:mx-0 md:flex-wrap md:px-0"
            role="group"
            aria-label={filterBy === 'category' ? '카테고리 필터' : '결제 수단 필터'}
          >
            {filterBy === 'category'
              ? [null, ...chips].map((c) => (
                  <Fragment key={c ?? 'all'}>
                    <Chip active={category === c} onClick={() => setCategory(c)}>
                      {c === null ? (
                        '전체'
                      ) : (
                        <>
                          <CategoryIcon category={c} /> {c}
                        </>
                      )}
                    </Chip>
                    {/* 폰에서도 스크롤 없이 보이게 '전체' 바로 옆에 둔다 */}
                    {c === null && (
                      <button
                        type="button"
                        onClick={() => setShowAddCategory(true)}
                        className="flex min-h-11 shrink-0 items-center gap-1 rounded-full border border-dashed border-brand-300 px-4 text-sm font-bold whitespace-nowrap text-brand-600 hover:bg-white"
                      >
                        <Plus className="size-4" aria-hidden /> 카테고리 추가
                      </button>
                    )}
                  </Fragment>
                ))
              : [null, ...accounts].map((a) => (
                  <Chip key={a?.account ?? 'all'} active={account === (a?.account ?? null)} onClick={() => setAccount(a?.account ?? null)}>
                    {a === null ? (
                      '전체'
                    ) : (
                      <>
                        <MethodIcon name={a.account} methods={methods ?? []} /> {a.account}
                        {methods?.find((m) => m.name === a.account)?.last4 && <span className="ml-1 opacity-70">··{methods.find((m) => m.name === a.account)!.last4}</span>}
                        <span className="ml-1.5 font-bold opacity-80">{a.expense > 0 ? `-${formatWon(a.expense)}` : `+${formatWon(a.income)}`}</span>
                      </>
                    )}
                  </Chip>
                ))}
            {filterBy === 'category' && (
              <button
                type="button"
                onClick={() => setShowMenu('categories')}
                className="min-h-11 shrink-0 rounded-full border border-dashed border-slate-300 px-4 text-sm font-semibold whitespace-nowrap text-slate-500 hover:bg-white"
              >
                ⚙️ 카테고리 관리
              </button>
            )}
            {filterBy === 'account' && (
              <button
                type="button"
                onClick={() => setShowMenu('methods')}
                className="min-h-11 shrink-0 rounded-full border border-dashed border-slate-300 px-4 text-sm font-semibold whitespace-nowrap text-slate-500 hover:bg-white"
              >
                ⚙️ 카드 · 계좌 관리
              </button>
            )}
          </div>
        </div>
      )}
    </>
  )

  return (
    <>
      <PageHeader
        title="가계부"
        action={
          <div className="flex gap-1 sm:gap-2">
            <Button variant="secondary" className="w-11 px-0! max-md:hidden sm:w-12" onClick={() => setShowMenu('menu')} aria-label="예산, 차트, 통계, 고정 금액 메뉴" title="메뉴">
              <Menu className="size-5" aria-hidden />
            </Button>
            <Button variant="secondary" className="w-11 px-0! sm:w-12" onClick={() => setPhotoMenu(true)} aria-label="사진으로 기록" title="사진으로 기록">
              <Camera className="size-5" aria-hidden />
            </Button>
            {/* 폰은 저금통을 달 옆(🐷)으로 옮겨 위쪽 버튼 줄을 줄인다 */}
            <Button variant="secondary" className="max-sm:hidden sm:w-auto sm:px-3.5!" onClick={() => setShowSavings(true)} aria-label="저축 · 적금" title="저축 · 적금">
              <PiggyBank className="size-[18px]" aria-hidden />
              <span className="hidden sm:inline">저축</span>
            </Button>
          </div>
        }
      />

      {/* 내역 추가: 맨 위로 올라가지 않아도 되게 오른쪽 아래에 떠 있는 동그라미 (스크롤해도 따라온다) */}
      <button
        type="button"
        onClick={() => setEditor({ mode: 'add' })}
        className="bg-grad on-grad fixed right-4 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-30 flex size-14 items-center justify-center rounded-full shadow-float transition active:scale-95 short:bottom-[calc(3.75rem+env(safe-area-inset-bottom))] short:size-12 md:right-8 md:bottom-8 short:md:bottom-4"
        aria-label="내역 추가"
        title="내역 추가"
      >
        <Plus className="size-7" strokeWidth={2.6} aria-hidden />
      </button>

      <div className="-mt-2 mb-4 flex justify-end">
        <div className="flex gap-1 rounded-2xl bg-slate-200/70 p-1" role="radiogroup" aria-label="보기 방식">
          {(
            [
              ['list', '목록', List],
              ['calendar', '달력', CalendarDays],
            ] as const
          ).map(([key, label, Icon]) => (
            <button
              key={key}
              type="button"
              role="radio"
              aria-checked={view === key}
              onClick={() => setView(key)}
              className={`flex min-h-10 items-center gap-1 rounded-xl px-3 text-sm font-semibold ${view === key ? 'bg-white text-slate-900 shadow-card' : 'text-slate-500'}`}
            >
              <Icon className="size-[18px]" aria-hidden />
              {label}
            </button>
          ))}
        </div>
      </div>

      {pay.candidates.length > 0 && (
        <button
          type="button"
          onClick={() => setShowPay(true)}
          className="mb-4 flex w-full items-center gap-3 rounded-3xl bg-brand-50 p-4 text-left ring-1 ring-brand-100 transition active:scale-[0.99]"
        >
          <span className="bg-grad on-grad flex size-10 shrink-0 items-center justify-center rounded-2xl">
            <BellRing className="size-5" aria-hidden />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[15px] font-bold text-slate-800">결제 알림 {pay.candidates.length}건이 와 있어요</span>
            <span className="block truncate text-xs text-slate-500">
              {pay.candidates
                .slice(0, 2)
                .map((c) => `${c.guess.merchant} ${formatWon(c.guess.amount)}`)
                .join(' · ')}
              {pay.candidates.length > 2 && ' …'} · 확인하고 기록하기
            </span>
          </span>
          <ChevronRight className="size-5 shrink-0 text-slate-400" aria-hidden />
        </button>
      )}
      {pay.available && pay.granted === false && !promoHidden && (
        <div className="mb-4 flex items-center gap-2 rounded-3xl bg-white p-3 pl-4 shadow-card">
          <BellRing className="size-5 shrink-0 text-brand-500" aria-hidden />
          <button type="button" onClick={() => setShowPayGuide(true)} className="min-w-0 flex-1 text-left text-sm">
            <span className="font-semibold text-slate-800">카드 결제 알림으로 자동 기록</span>
            <span className="block text-xs text-slate-500">한 번 켜 두면 결제할 때마다 기록할지 물어봐요 · 켜는 방법</span>
          </button>
          <button type="button" onClick={closePromo} className="tap rounded-full p-2 text-slate-400 hover:bg-slate-100" aria-label="안내 닫기">
            <X className="size-4" aria-hidden />
          </button>
        </div>
      )}

      <MonthSummary
        year={ym.year}
        month={ym.month}
        summary={summary}
        onPrev={() => moveMonth(-1)}
        onNext={() => moveMonth(1)}
        onSaving={() => setShowSavings(true)}
        onToday={
          isThisMonth
            ? undefined
            : () => {
                setYm(thisMonth)
                setSelected(today)
              }
        }
      />

      {view === 'list' && budgetAndFilters}

      {view === 'calendar' && items !== undefined && (
        <>
          <MoneyCalendar
            month={monthKey}
            today={today}
            selected={selected}
            items={filtered ?? []}
            onSelect={setSelected}
            onAdd={(d) => {
              setSelected(d)
              setEditor({ mode: 'add', date: d })
            }}
          />
          <div className="mb-2 flex items-center justify-between px-1">
            <h2 className="text-[17px] font-bold">{dayTitle(selected)}</h2>
            <button
              type="button"
              onClick={() => setEditor({ mode: 'add', date: selected })}
              className="flex items-center gap-1 rounded-full bg-brand-50 px-3 py-1.5 text-sm font-bold text-brand-700"
            >
              <Plus className="size-4" strokeWidth={3} aria-hidden /> 이날 추가
            </button>
          </div>
          {dayItems.length === 0 ? (
            <p className="card mb-4 px-4 py-6 text-center text-sm text-slate-500">이날은 기록이 없어요</p>
          ) : (
            <div className="mb-4">
              <TransactionList items={dayItems} onSelect={(item) => setEditor({ mode: 'view', item })} />
            </div>
          )}
        </>
      )}

      {view === 'calendar' && budgetAndFilters}

      {view === 'calendar' || items === undefined || filtered === undefined ? null : items.length === 0 ? (
        <EmptyState
          icon="💳"
          title="첫 내역을 기록해 보세요"
          description="이 달에는 아직 기록이 없어요."
          action={<Button className="px-4! whitespace-nowrap sm:px-5!" onClick={() => setEditor({ mode: 'add' })} aria-label="내역 추가">
              + <span className="hidden sm:inline">내역 </span>추가
            </Button>}
        />
      ) : (
        filtered.length === 0 ? (
          <EmptyState
            icon="🔍"
            title={`이 달에는 ${filterName} 내역이 없어요`}
            action={
              <Button variant="secondary" onClick={() => changeFilterBy(filterBy)}>
                전체 보기
              </Button>
            }
          />
        ) : (
          <TransactionList items={filtered} onSelect={(item) => setEditor({ mode: 'view', item })} />
        )
      )}
      {/* 떠 있는 추가 버튼에 마지막 내역이 가리지 않게 */}
      <div className="h-16" aria-hidden />

      <Modal
        open={editor !== null}
        title={
          editor?.mode === 'view'
            ? '내역 자세히'
            : editor?.mode === 'edit'
              ? '내역 수정'
              : editor?.draft
                ? `AI가 찾은 내역${queue.length > 1 ? ` (${queue.length}개 남음)` : ''}`
                : '내역 추가'
        }
        onClose={closeEditor}
      >
        {editor?.mode === 'view' && (
          <TransactionDetail
            item={editor.item}
            onEdit={() => setEditor({ mode: 'edit', item: editor.item })}
            onDelete={() => setDeleting(editor.item)}
            onResolve={(name, remember) => resolve(editor.item, name, remember)}
          />
        )}
        {editor && editor.mode !== 'view' && (
          <TransactionForm
            key={editor.mode === 'edit' ? editor.item.id : editor.draft ? `draft-${queue.length}` : 'new'}
            initial={editor.mode === 'edit' ? editor.item : undefined}
            draft={editor.mode === 'add' ? editor.draft : undefined}
            defaultDate={editor.mode === 'add' ? editor.date : undefined}
            onSubmit={save}
            onDelete={editor.mode === 'edit' ? () => setDeleting(editor.item) : undefined}
          />
        )}
      </Modal>

      <Modal open={photoMenu} title="사진으로 기록" onClose={() => setPhotoMenu(false)}>
        <div className="grid gap-2.5">
          {(
            [
              ['🧾', '은행·카드 앱 캡처', '거래 내역이나 결제 알림 캡처에서 날짜·금액·가게를 찾아 한 번에 기록해요', () => setShowBank(true)],
              ['🍜', '음식 사진', '먹은 음식 사진으로 가게와 메뉴 가격을 찾아 기록해요', () => setShowMeal(true)],
            ] as const
          ).map(([icon, title, desc, open]) => (
            <button
              key={title}
              type="button"
              onClick={() => {
                setPhotoMenu(false)
                open()
              }}
              className="flex items-center gap-3 rounded-2xl bg-slate-50 p-4 text-left transition hover:bg-brand-50 active:scale-[0.99]"
            >
              <span className="bg-grad-soft flex size-12 shrink-0 items-center justify-center rounded-2xl text-2xl" aria-hidden>
                {icon}
              </span>
              <span className="min-w-0">
                <span className="block text-[15px] font-bold text-slate-800">{title}</span>
                <span className="mt-0.5 block text-xs text-slate-500">{desc}</span>
              </span>
            </button>
          ))}
        </div>
      </Modal>

      <Modal open={showBank} title="은행·카드 캡처로 기록" onClose={() => setShowBank(false)}>
        {showBank && (
          <BankCapture
            today={today}
            onDone={(n) => {
              setShowBank(false)
              toast(n > 0 ? `캡처에서 ${n}건을 기록했어요` : '저장한 내역이 없어요')
            }}
          />
        )}
      </Modal>

      <Modal open={showPay} title="결제 알림으로 기록" onClose={() => setShowPay(false)}>
        {showPay && (
          <PayNotifyReview
            candidates={pay.candidates}
            skipped={pay.skipped}
            onLater={() => setShowPay(false)}
            onDone={(n) => {
              setShowPay(false)
              pay.refresh()
              if (n > 0) toast(`결제 알림에서 ${n}건을 기록했어요`)
            }}
          />
        )}
      </Modal>

      <Modal open={showPayGuide} title="결제 알림으로 자동 기록" onClose={() => setShowPayGuide(false)}>
        {showPayGuide && <PayNotifyGuide granted={pay.granted} />}
      </Modal>

      <Modal open={showMeal} title="음식 사진으로 기록" onClose={() => setShowMeal(false)}>
        {showMeal && <MealCapture onSave={saveMeal} />}
      </Modal>

      <AddCategorySheet
        open={showAddCategory}
        onClose={() => setShowAddCategory(false)}
        onAdded={(name) => {
          setShowAddCategory(false)
          setCategory(name)
        }}
        onManage={() => {
          setShowAddCategory(false)
          setShowMenu('categories')
        }}
      />
      {showMenu && <MoneyMenu onClose={() => setShowMenu(null)} today={today} initialView={showMenu} />}

      <Modal open={showSavings} title="저축 · 적금" onClose={() => setShowSavings(false)}>
        {showSavings && (
          <SavingsManager
            today={today}
            onOpenTransaction={(item) => {
              setShowSavings(false)
              setEditor({ mode: 'view', item })
            }}
          />
        )}
      </Modal>

      <ConfirmDialog
        open={deleting !== null}
        title="내역 삭제"
        message="이 내역을 삭제할까요? 30일 동안은 설정 › 휴지통에서 되살릴 수 있어요."
        confirmLabel="삭제"
        danger
        onConfirm={confirmDelete}
        onCancel={() => setDeleting(null)}
      />
    </>
  )
}

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  // 고른 칩이 가로 스크롤 밖에 있으면 보이게 옮긴다 (새로 만든 카테고리가 맨 뒤에 붙을 때)
  const ref = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (active) ref.current?.scrollIntoView?.({ block: 'nearest', inline: 'nearest', behavior: 'smooth' })
  }, [active])
  return (
    <button
      ref={ref}
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`min-h-11 shrink-0 rounded-full px-4 text-sm font-semibold whitespace-nowrap transition-colors ${
        active ? 'bg-grad on-grad shadow-float' : 'bg-white text-slate-600 shadow-card hover:bg-slate-50'
      }`}
    >
      {children}
    </button>
  )
}
