"use client";

import { useSyncExternalStore } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Archive, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { ADMIN_NAV_GROUPS, ADMIN_NAV_HOME, type AdminNavItem } from "@/shared/constants/admin";
import {
  filterAdminNavGroups,
  findActiveAdminNavGroupId,
  getArchivedSectionKey,
  isAdminNavItemActive,
  parseAdminNavOpenState,
  splitArchivedAdminNavItems,
} from "@/shared/utils/adminNav";
import type { UserRole } from "@/domain/entities";

/** 그룹 접힘 상태를 저장하는 localStorage 키 */
const OPEN_STATE_STORAGE_KEY = "admin-nav-open-groups";

/** 보관 목록 제목 기본값 */
const DEFAULT_ARCHIVED_TITLE = "지난 항목";

/** 같은 탭 안에서 접힘 상태 변경을 알리는 이벤트 (데스크톱 사이드바·모바일 드로어 동기화) */
const OPEN_STATE_CHANGE_EVENT = "admin-nav-open-groups-change";

function readOpenState(): string | null {
  try {
    return window.localStorage.getItem(OPEN_STATE_STORAGE_KEY);
  } catch {
    return null;
  }
}

function subscribeOpenState(onChange: () => void): () => void {
  window.addEventListener(OPEN_STATE_CHANGE_EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(OPEN_STATE_CHANGE_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

/** 서버 렌더링에서는 저장값이 없다고 보고, 현재 페이지가 속한 그룹만 펼칩니다. */
const getServerOpenState = () => null;

function writeOpenState(state: Record<string, boolean>): void {
  try {
    window.localStorage.setItem(OPEN_STATE_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // 저장이 막힌 환경(시크릿 모드 등)에서는 이번 화면에서만 반영되지 않아도 괜찮습니다.
  }
  window.dispatchEvent(new Event(OPEN_STATE_CHANGE_EVENT));
}

interface AdminSidebarNavProps {
  onNavigate?: () => void;
  /** 로그인한 사용자 역할 (roles가 지정된 메뉴 노출 여부 판단) */
  role?: UserRole | null;
}

interface NavLinkProps {
  item: AdminNavItem;
  active: boolean;
  onNavigate?: () => void;
}

function NavLink({ item, active, onNavigate }: NavLinkProps) {
  return (
    <Link
      href={item.href}
      onClick={onNavigate}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
        active ? "bg-primary text-white" : "text-gray-1 hover:bg-gray-6 hover:text-gray-black"
      )}
    >
      <item.icon className="h-4 w-4 shrink-0" />
      <span className="truncate">{item.title}</span>
      {item.badge && (
        <span className="ml-auto rounded-full bg-gray-2 px-2 py-0.5 text-xs text-white">
          {item.badge}
        </span>
      )}
    </Link>
  );
}

/**
 * 관리자 사이드바 네비게이션 목록 (데스크톱 사이드바·모바일 드로어 공용)
 *
 * 대시보드를 맨 위에 두고, 나머지 메뉴는 그룹별로 접고 펼칩니다.
 * 현재 페이지가 속한 그룹은 기본으로 펼쳐지고, 사용자가 접고 편 상태는 브라우저에 기억합니다.
 * archived 메뉴(지난 행사 등)는 그룹 안의 접힌 하위 목록에 모읍니다.
 */
export function AdminSidebarNav({ onNavigate, role }: AdminSidebarNavProps) {
  const pathname = usePathname();
  const rawOpenState = useSyncExternalStore(subscribeOpenState, readOpenState, getServerOpenState);
  const openState = parseAdminNavOpenState(rawOpenState);

  const groups = filterAdminNavGroups(ADMIN_NAV_GROUPS, role);
  const activeGroupId = findActiveAdminNavGroupId(groups, pathname);

  /** 저장값이 없으면 현재 페이지를 포함할 때만 펼칩니다. */
  const isOpen = (key: string, containsActive: boolean) => openState[key] ?? containsActive;

  const toggle = (key: string, containsActive: boolean) => {
    writeOpenState({ ...openState, [key]: !isOpen(key, containsActive) });
  };

  const renderLinks = (items: readonly AdminNavItem[]) =>
    items.map((item) => (
      <NavLink
        key={item.href}
        item={item}
        active={isAdminNavItemActive(pathname, item.href)}
        onNavigate={onNavigate}
      />
    ));

  return (
    <nav className="flex flex-col gap-1 p-4" aria-label="관리자 메뉴">
      <NavLink
        item={ADMIN_NAV_HOME}
        active={isAdminNavItemActive(pathname, ADMIN_NAV_HOME.href)}
        onNavigate={onNavigate}
      />

      {groups.map((group) => {
        const containsActive = group.id === activeGroupId;
        const open = isOpen(group.id, containsActive);
        const panelId = `admin-nav-group-${group.id}`;

        const { current, archived } = splitArchivedAdminNavItems(group.items);
        const archivedKey = getArchivedSectionKey(group.id);
        const archivedContainsActive = archived.some((item) =>
          isAdminNavItemActive(pathname, item.href)
        );
        const archivedOpen = isOpen(archivedKey, archivedContainsActive);
        const archivedPanelId = `${panelId}-archived`;

        return (
          <div key={group.id} className="mt-2">
            <button
              type="button"
              onClick={() => toggle(group.id, containsActive)}
              aria-expanded={open}
              aria-controls={panelId}
              className={cn(
                "flex w-full items-center gap-3 rounded-lg px-3 py-2 text-xs font-semibold transition-colors hover:bg-gray-6",
                containsActive ? "text-primary" : "text-gray-2"
              )}
            >
              <group.icon className="h-4 w-4 shrink-0" />
              <span className="truncate">{group.title}</span>
              <ChevronDown
                className={cn(
                  "ml-auto h-4 w-4 shrink-0 transition-transform",
                  open ? "rotate-0" : "-rotate-90"
                )}
              />
            </button>

            {open && (
              <div id={panelId} className="mt-1 flex flex-col gap-1 pl-3">
                {renderLinks(current)}

                {archived.length > 0 && (
                  <div>
                    <button
                      type="button"
                      onClick={() => toggle(archivedKey, archivedContainsActive)}
                      aria-expanded={archivedOpen}
                      aria-controls={archivedPanelId}
                      className={cn(
                        "flex w-full items-center gap-3 rounded-lg px-3 py-2 text-xs transition-colors hover:bg-gray-6",
                        archivedContainsActive ? "text-primary" : "text-gray-2"
                      )}
                    >
                      <Archive className="h-4 w-4 shrink-0" />
                      <span className="truncate">
                        {group.archivedTitle ?? DEFAULT_ARCHIVED_TITLE} ({archived.length})
                      </span>
                      <ChevronDown
                        className={cn(
                          "ml-auto h-4 w-4 shrink-0 transition-transform",
                          archivedOpen ? "rotate-0" : "-rotate-90"
                        )}
                      />
                    </button>
                    {archivedOpen && (
                      <div id={archivedPanelId} className="mt-1 flex flex-col gap-1 pl-3">
                        {renderLinks(archived)}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        );
      })}
    </nav>
  );
}

/**
 * 관리자 좌측 사이드바 컴포넌트 (데스크톱 전용, lg 이상 표시)
 */
export function AdminSidebar({ role }: { role?: UserRole | null }) {
  return (
    <aside className="fixed left-0 top-14 z-40 hidden h-[calc(100vh-3.5rem)] w-56 overflow-y-auto border-r border-gray-5 bg-white lg:block">
      <AdminSidebarNav role={role} />
    </aside>
  );
}
