import { Suspense } from 'react'
import { Route, Routes } from 'react-router-dom'
import LoginScreen from './components/account/LoginScreen'
import SyncChoiceDialog from './components/account/SyncChoiceDialog'
import AppLayout from './components/layout/AppLayout'
import AppUpdatePrompt from './components/layout/AppUpdatePrompt'
import GuideTour from './components/guide/GuideTour'
import LockScreen from './components/layout/LockScreen'
import Splash from './components/layout/Splash'
import DashboardPage from './pages/DashboardPage'
import { lazyPage } from './lib/lazyPage'

// 첫 화면(대시보드)만 바로 싣고, 나머지 화면은 따로 떼어 둔다 → 앱을 켤 때 읽을 코드가 줄어 첫 화면이 빨리 뜬다.
// 첫 화면이 뜨고 나면 쉬는 틈에 나머지도 미리 읽어 두어서, 탭을 옮길 때는 기다리지 않는다
const TransactionsPage = lazyPage(() => import('./pages/TransactionsPage'))
const TodosPage = lazyPage(() => import('./pages/TodosPage'))
const DiaryPage = lazyPage(() => import('./pages/DiaryPage'))
const MemoPage = lazyPage(() => import('./pages/MemoPage'))
const CalendarPage = lazyPage(() => import('./pages/CalendarPage'))
const BookmarksPage = lazyPage(() => import('./pages/BookmarksPage'))
const SharePage = lazyPage(() => import('./pages/SharePage'))
const SearchPage = lazyPage(() => import('./pages/SearchPage'))
const ReportPage = lazyPage(() => import('./pages/ReportPage'))
const RoutePage = lazyPage(() => import('./pages/RoutePage'))
const SettingsPage = lazyPage(() => import('./pages/SettingsPage'))
const AdminPage = lazyPage(() => import('./pages/AdminPage'))
const NotFoundPage = lazyPage(() => import('./pages/NotFoundPage'))
const WidgetWindowPage = lazyPage(() => import('./pages/WidgetWindowPage'))
const WidgetLoginPage = lazyPage(() => import('./pages/WidgetLoginPage'))

export default function App() {
  return (
    <>
    <Splash />
    <LockScreen />
    <LoginScreen />
    <SyncChoiceDialog />
    <AppUpdatePrompt />
    <GuideTour />
    <Routes>
      {/* 컴퓨터 바탕화면용 달력 위젯 창 (메뉴 · 탭 없이 달력만) */}
      <Route
        path="widget"
        element={
          <Suspense fallback={null}>
            <WidgetWindowPage />
          </Suspense>
        }
      />
      {/* 컴퓨터 위젯 앱의 구글 로그인 (기본 브라우저에서 열린다) */}
      <Route
        path="widget-login"
        element={
          <Suspense fallback={null}>
            <WidgetLoginPage />
          </Suspense>
        }
      />
      <Route element={<AppLayout />}>
        <Route index element={<DashboardPage />} />
        <Route path="money" element={<TransactionsPage />} />
        <Route path="todos" element={<TodosPage />} />
        <Route path="diary" element={<DiaryPage />} />
        <Route path="memo" element={<MemoPage />} />
        <Route path="calendar" element={<CalendarPage />} />
        <Route path="scraps" element={<BookmarksPage />} />
        <Route path="share" element={<SharePage />} />
        <Route path="search" element={<SearchPage />} />
        <Route path="report" element={<ReportPage />} />
        <Route path="route" element={<RoutePage />} />
        <Route path="settings" element={<SettingsPage />} />
        <Route path="settings/:section" element={<SettingsPage />} />
        <Route path="admin" element={<AdminPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
    </>
  )
}
