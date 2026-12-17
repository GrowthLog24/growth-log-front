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
  children?: AdminNavItem[];
  /** 이 역할에게만 메뉴를 보여 줍니다 (없으면 모두에게 표시) */
  roles?: readonly UserRole[];
}

/**
 * 관리자 네비게이션 아이템 목록
 */
export const ADMIN_NAV_ITEMS: AdminNavItem[] = [
  {
    title: "대시보드",
    href: "/admin",
    icon: LayoutDashboard,
  },
  {
    title: "모집/사전등록 신청",
    href: "/admin/recruitment",
    icon: Users,
  },
  {
    title: "커뮤니티 블로그",
    href: "/admin/community-blogs",
    icon: Rss,
  },
  {
    title: "활동 기록",
    href: "/admin/activities",
    icon: FolderKanban,
  },
  {
    title: "수상 내역",
    href: "/admin/awards",
    icon: Trophy,
  },
  {
    title: "멤버 후기",
    href: "/admin/testimonials",
    icon: MessageSquare,
  },
  {
    title: "공지사항",
    href: "/admin/notices",
    icon: Megaphone,
  },

  {
    title: "블로그 자동 게시",
    href: "/admin/blog-publisher",
    icon: FileUp,
  },
  {
    title: "카드뉴스 제작",
    href: "/admin/instagram-content",
    icon: Instagram,
  },
  {
    title: "KNOU 홍보 게시",
    href: "/admin/promotion-posts",
    icon: Send,
  },
  {
    title: "FAQ",
    href: "/admin/faqs",
    icon: HelpCircle,
  },
  {
    title: "월별 일정",
    href: "/admin/schedules",
    icon: CalendarDays,
  },
  {
    title: "멤버 관리",
    href: "/admin/members",
    icon: UserRoundSearch,
  },
  {
    title: "정기모임 출결",
    href: "/admin/meetings",
    icon: ClipboardCheck,
  },
  {
    title: "출석 통계",
    href: "/admin/attendance",
    icon: BarChart3,
  },
  {
    title: "행사 타임테이블",
    href: "/admin/events",
    icon: CalendarClock,
  },
  {
    title: "해커톤",
    href: "/admin/hackathon",
    icon: Hammer,
  },
  {
    title: "홍보물 QR 발급",
    href: "/admin/promotion-qr",
    icon: QrCode,
  },
  {
    title: "홍보물 제작",
    href: "/admin/promotion-materials",
    icon: IdCard,
  },
  {
    title: "CTA 버튼 설정",
    href: "/admin/cta",
    icon: MousePointerClick,
  },
  {
    title: "사이트 정보 설정",
    href: "/admin/settings",
    icon: Settings,
  },
  {
    title: "관리자 계정",
    href: "/admin/accounts",
    icon: ShieldCheck,
    roles: ["admin"],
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
  "/admin/events": "행사 타임테이블",
  "/admin/hackathon": "해커톤",
  "/admin/promotion-qr": "홍보물 QR 발급",
  "/admin/promotion-materials": "홍보물 제작",
  "/admin/cta": "CTA 버튼 설정",
  "/admin/settings": "사이트 정보 설정",
  "/admin/accounts": "관리자 계정",
};
