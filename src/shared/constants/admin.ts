import {
  LayoutDashboard,
  Settings,
  Megaphone,
  HelpCircle,
  Users,
  FolderKanban,
  MessageSquare,
  CalendarDays,
  Rss,
  UserRoundSearch,
  CalendarClock,
  ClipboardCheck,
  BarChart3,
  Trophy,
  MousePointerClick,
  FileUp,
  Instagram,
  QrCode,
  Send,
  IdCard,
  Hammer,
  ShieldCheck,
  PartyPopper,
  TreePine,
  Scale,
  PanelTop,
  type LucideIcon,
} from "lucide-react";
import type { UserRole } from "@/domain/entities";

/**
 * 관리자 네비게이션 아이템 타입
 */
export interface AdminNavItem {
  title: string;
  href: string;
  icon: LucideIcon;
  badge?: string;
  /** 이 역할에게만 메뉴를 보여 줍니다 (없으면 모두에게 표시) */
  roles?: readonly UserRole[];
  /**
   * 끝난 행사처럼 자주 쓰지 않는 메뉴면 true.
   * 그룹 안의 접힌 하위 목록(archivedTitle)으로 옮겨집니다. 페이지는 그대로 열 수 있습니다.
   */
  archived?: boolean;
}

/**
 * 관리자 네비게이션 그룹 타입 (사이드바에서 접고 펼치는 단위)
 */
export interface AdminNavGroup {
  /** 접힘 상태 저장 키 (바꾸면 저장된 접힘 상태가 초기화됩니다) */
  id: string;
  title: string;
  icon: LucideIcon;
  items: AdminNavItem[];
  /** archived 메뉴를 모아 두는 하위 목록 제목 (기본: "지난 항목") */
  archivedTitle?: string;
}

/**
 * 그룹 밖 최상단에 두는 대시보드 메뉴
 */
export const ADMIN_NAV_HOME: AdminNavItem = {
  title: "대시보드",
  href: "/admin",
  icon: LayoutDashboard,
};

/**
 * 관리자 네비게이션 그룹 목록
 *
 * 그룹은 Server Action 권한 그룹(domain/auth/permissions)과 거의 같게 나눕니다.
 */
export const ADMIN_NAV_GROUPS: AdminNavGroup[] = [
  {
    id: "members",
    title: "회원·모집",
    icon: Users,
    items: [
      { title: "모집/사전등록 신청", href: "/admin/recruitment", icon: Users },
      { title: "멤버 관리", href: "/admin/members", icon: UserRoundSearch },
    ],
  },
  {
    id: "operations",
    title: "모임 운영",
    icon: ClipboardCheck,
    items: [
      { title: "정기모임 출결", href: "/admin/meetings", icon: ClipboardCheck },
      { title: "출석 통계", href: "/admin/attendance", icon: BarChart3 },
    ],
  },
  /**
   * 행사 그룹
   *
   * - 새 행사용 페이지를 만들면 items에 한 줄 추가합니다.
   * - 행사가 끝나면 지우지 말고 `archived: true`만 붙입니다. "지난 행사" 아래로 접힙니다.
   */
  {
    id: "events",
    title: "행사",
    icon: PartyPopper,
    archivedTitle: "지난 행사",
    items: [
      { title: "행사 타임테이블", href: "/admin/events", icon: CalendarClock },
      { title: "6기 송년회 회고 트리 (12월)", href: "/admin/reflection", icon: TreePine },
      { title: "6기 송년회 밸런스게임 (12월)", href: "/admin/balance", icon: Scale },
      { title: "6기 해커톤 (11월)", href: "/admin/hackathon", icon: Hammer, archived: true },
    ],
  },
  {
    id: "content",
    title: "사이트 콘텐츠",
    icon: FolderKanban,
    items: [
      { title: "활동 기록", href: "/admin/activities", icon: FolderKanban },
      { title: "수상 내역", href: "/admin/awards", icon: Trophy },
      { title: "멤버 후기", href: "/admin/testimonials", icon: MessageSquare },
      { title: "커뮤니티 블로그", href: "/admin/community-blogs", icon: Rss },
      { title: "공지사항", href: "/admin/notices", icon: Megaphone },
      { title: "FAQ", href: "/admin/faqs", icon: HelpCircle },
      { title: "월별 일정", href: "/admin/schedules", icon: CalendarDays },
    ],
  },
  {
    id: "promotion",
    title: "홍보·마케팅",
    icon: Send,
    items: [
      { title: "홍보물 QR 발급", href: "/admin/promotion-qr", icon: QrCode },
      { title: "홍보물 제작", href: "/admin/promotion-materials", icon: IdCard },
      { title: "카드뉴스 제작", href: "/admin/instagram-content", icon: Instagram },
      { title: "블로그 자동 게시", href: "/admin/blog-publisher", icon: FileUp },
      { title: "KNOU 홍보 게시", href: "/admin/promotion-posts", icon: Send },
    ],
  },
  {
    id: "settings",
    title: "설정",
    icon: Settings,
    items: [
      { title: "CTA 버튼 설정", href: "/admin/cta", icon: MousePointerClick },
      { title: "홈 팝업 설정", href: "/admin/popup", icon: PanelTop },
      { title: "사이트 정보 설정", href: "/admin/settings", icon: Settings },
      { title: "관리자 계정", href: "/admin/accounts", icon: ShieldCheck, roles: ["admin"] },
    ],
  },
];

/**
 * 관리자 페이지 제목 맵
 */
export const ADMIN_PAGE_TITLES: Record<string, string> = {
  "/admin": "대시보드",
  "/admin/recruitment": "모집/사전등록 신청",
  "/admin/community-blogs": "커뮤니티 블로그",
  "/admin/activities": "활동 기록",
  "/admin/awards": "수상 내역",
  "/admin/testimonials": "멤버 후기",
  "/admin/notices": "공지사항",
  "/admin/blog-publisher": "블로그 자동 게시",
  "/admin/instagram-content": "카드뉴스 제작",
  "/admin/promotion-posts": "KNOU 홍보 게시",
  "/admin/faqs": "FAQ",
  "/admin/schedules": "월별 일정",
  "/admin/members": "멤버 관리",
  "/admin/meetings": "정기모임 출결",
  "/admin/attendance": "출석 통계",
  "/admin/events": "행사 타임테이블",
  "/admin/hackathon": "해커톤",
  "/admin/reflection": "송년회 회고 트리",
  "/admin/balance": "송년회 밸런스게임",
  "/admin/promotion-qr": "홍보물 QR 발급",
  "/admin/promotion-materials": "홍보물 제작",
  "/admin/cta": "CTA 버튼 설정",
  "/admin/popup": "홈 팝업 설정",
  "/admin/settings": "사이트 정보 설정",
  "/admin/accounts": "관리자 계정",
};
