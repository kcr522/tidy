import { normalize } from './search'

/** 설정 첫 화면 목록 (갤럭시 설정처럼 줄을 누르면 그 항목 화면으로 들어간다) */
export type SettingsSectionId =
  | 'account'
  | 'customize'
  | 'font'
  | 'widget'
  | 'tabs'
  | 'start'
  | 'notify'
  | 'lock'
  | 'backup'
  | 'trash'
  | 'storage'
  | 'pay'
  | 'route'
  | 'google'
  | 'samsung'
  | 'ai'
  | 'scrap'
  | 'update'

export interface SettingsMenuItem {
  /** 화면 주소 /settings/<id>. 'guide' · 'admin' 은 화면 대신 바로 동작한다 */
  id: SettingsSectionId | 'guide' | 'admin'
  title: string
  /** 검색에만 쓰는 낱말 (그 화면 안에 있는 기능 이름) */
  keywords: string[]
}

/** 맨 위 프로필 카드 (계정) */
export const ACCOUNT_ITEM: SettingsMenuItem = { id: 'account', title: '계정', keywords: ['로그인', '로그아웃', '구글', '동기화', '클라우드'] }

/** 둥근 카드 하나에 묶이는 줄들. 순서가 곧 화면 순서 */
export const SETTINGS_GROUPS: SettingsMenuItem[][] = [
  [{ id: 'guide', title: '사용 가이드', keywords: ['안내', '도움말', '처음'] }],
  [
    { id: 'customize', title: '꾸미기', keywords: ['사진', '배경', '색', '테마', '시작 화면', '스플래시', '다크', '투명도', '캐릭터'] },
    { id: 'font', title: '글꼴', keywords: ['폰트', '글씨'] },
    { id: 'tabs', title: '메뉴 · 아래 탭', keywords: ['탭', '하단', '순서', '메뉴 숨기기', '메모', '리포트', '이동 기록'] },
    { id: 'start', title: '처음 열리는 화면', keywords: ['첫 화면', '켜면', '열리는', '기본 화면', '홈'] },
    { id: 'widget', title: '홈 화면 위젯', keywords: ['위젯', '바탕화면', '달력', '투명'] },
  ],
  [
    { id: 'notify', title: '알림', keywords: ['알람', '리마인더', '할 일 알림', '적금 알림', '정기 지출', '예산', '푸시'] },
    { id: 'lock', title: '앱 잠금', keywords: ['비밀번호', 'PIN', '지문', '보안', '잠금'] },
    { id: 'trash', title: '휴지통', keywords: ['되살리기', '복구', '지운 것', '삭제한', '30일'] },
    { id: 'storage', title: '저장 공간', keywords: ['용량', '사진 크기', '파일 크기', '정리', '공간 부족'] },
    { id: 'backup', title: '백업 및 데이터', keywords: ['자동 백업', '내보내기', '가져오기', '삭제', '저장된 데이터', '복원'] },
  ],
  [
    { id: 'pay', title: '결제 알림 기록', keywords: ['카드', '알림', '가게 이름', '가계부', '자동 기록', '제외 앱'] },
    { id: 'route', title: '이동 기록', keywords: ['지도', '위치', '걸음', '워치', '헬스'] },
  ],
  [
    { id: 'google', title: '구글 캘린더', keywords: ['일정', '캘린더', '연동', 'iCal'] },
    { id: 'samsung', title: '삼성 캘린더', keywords: ['일정', '캘린더', '폰 캘린더', '연동'] },
  ],
  [
    { id: 'ai', title: 'AI', keywords: ['Gemini', 'Groq', '키', '비서', '인공지능', '한마디'] },
    { id: 'scrap', title: '스크랩', keywords: ['자동 캡처', '저장', '링크'] },
  ],
  [
    { id: 'update', title: '앱 업데이트', keywords: ['버전', '새 버전', '설치', 'APK'] },
    { id: 'admin', title: '관리자 페이지', keywords: ['관리자', '사용량'] },
  ],
]

/** 화면이 있는 항목 id 인지 (모르는 주소면 첫 화면으로 돌린다) */
export function isSettingsSection(id: string | undefined): id is SettingsSectionId {
  return id === 'account' || SETTINGS_GROUPS.some((g) => g.some((it) => it.id === id && it.id !== 'guide' && it.id !== 'admin'))
}

/** 주소 id → 제목 */
export function settingsTitle(id: SettingsSectionId): string {
  for (const it of [ACCOUNT_ITEM, ...SETTINGS_GROUPS.flat()]) if (it.id === id) return it.title
  return '설정'
}

/** 검색: 제목이나 숨은 낱말에 검색어가 들어 있는 줄만 (띄어쓰기 · 대소문자 무시) */
export function filterSettings(query: string, groups: SettingsMenuItem[][] = SETTINGS_GROUPS): SettingsMenuItem[] {
  const q = normalize(query)
  if (!q) return []
  return [ACCOUNT_ITEM, ...groups.flat()].filter((it) => [it.title, ...it.keywords].some((w) => normalize(w).includes(q)))
}
