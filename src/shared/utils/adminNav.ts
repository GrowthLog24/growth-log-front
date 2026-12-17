import type { UserRole } from "@/domain/entities";
import type { AdminNavGroup, AdminNavItem } from "@/shared/constants/admin";

/** 대시보드 경로 (하위 경로 매칭에서 제외) */
const ADMIN_HOME_HREF = "/admin";

/**
 * 메뉴가 현재 경로를 가리키는지 확인합니다.
 *
 * 하위 페이지(예: /admin/notices/create)도 해당 메뉴로 봅니다.
 * 대시보드(/admin)는 모든 경로의 접두사이므로 정확히 같을 때만 활성입니다.
 *
 * @param {string} pathname - 현재 경로
 * @param {string} href - 메뉴 경로
 * @returns {boolean} 활성 메뉴면 true
 *
 * @example
 * isAdminNavItemActive("/admin/notices/create", "/admin/notices"); // => true
 * isAdminNavItemActive("/admin/notices", "/admin"); // => false
 */
export function isAdminNavItemActive(pathname: string, href: string): boolean {
  if (pathname === href) return true;
  if (href === ADMIN_HOME_HREF) return false;
  return pathname.startsWith(`${href}/`);
}

/**
 * 역할에 따라 메뉴를 보여 줄지 판단합니다.
 *
 * @param {AdminNavItem} item - 메뉴
 * @param {UserRole | null | undefined} role - 로그인한 사용자 역할
 * @returns {boolean} 보여 주면 true
 */
export function isAdminNavItemVisible(
  item: AdminNavItem,
  role: UserRole | null | undefined
): boolean {
  if (!item.roles) return true;
  return role != null && item.roles.includes(role);
}

/**
 * 역할에 맞는 메뉴만 남긴 그룹 목록을 돌려줍니다. 메뉴가 하나도 없는 그룹은 뺍니다.
 *
 * @param {readonly AdminNavGroup[]} groups - 전체 그룹
 * @param {UserRole | null | undefined} role - 로그인한 사용자 역할
 * @returns {AdminNavGroup[]} 보여 줄 그룹 목록 (원본은 변경하지 않음)
 */
export function filterAdminNavGroups(
  groups: readonly AdminNavGroup[],
  role: UserRole | null | undefined
): AdminNavGroup[] {
  const result: AdminNavGroup[] = [];
  for (const group of groups) {
    const items = group.items.filter((item) => isAdminNavItemVisible(item, role));
    if (items.length > 0) {
      result.push({ ...group, items });
    }
  }
  return result;
}

/**
 * 현재 경로가 속한 그룹 ID를 찾습니다.
 *
 * @param {readonly AdminNavGroup[]} groups - 그룹 목록
 * @param {string} pathname - 현재 경로
 * @returns {string | null} 그룹 ID (어느 그룹에도 없으면 null)
 *
 * @example
 * findActiveAdminNavGroupId(ADMIN_NAV_GROUPS, "/admin/faqs/create"); // => "content"
 */
export function findActiveAdminNavGroupId(
  groups: readonly AdminNavGroup[],
  pathname: string
): string | null {
  for (const group of groups) {
    if (group.items.some((item) => isAdminNavItemActive(pathname, item.href))) {
      return group.id;
    }
  }
  return null;
}

/**
 * 그룹 메뉴를 평소 메뉴와 보관(archived) 메뉴로 나눕니다. 순서는 유지합니다.
 *
 * @param {readonly AdminNavItem[]} items - 그룹 메뉴
 * @returns {{ current: AdminNavItem[]; archived: AdminNavItem[] }} 나눈 메뉴
 */
export function splitArchivedAdminNavItems(items: readonly AdminNavItem[]): {
  current: AdminNavItem[];
  archived: AdminNavItem[];
} {
  const current: AdminNavItem[] = [];
  const archived: AdminNavItem[] = [];
  for (const item of items) {
    if (item.archived) {
      archived.push(item);
    } else {
      current.push(item);
    }
  }
  return { current, archived };
}

/**
 * 그룹 안 보관 목록의 접힘 상태 저장 키를 만듭니다.
 *
 * @param {string} groupId - 그룹 ID
 * @returns {string} 저장 키
 */
export function getArchivedSectionKey(groupId: string): string {
  return `${groupId}:archived`;
}

/**
 * localStorage에 저장된 그룹 접힘 상태 문자열을 해석합니다.
 *
 * 저장값이 없거나 깨져 있으면 빈 객체를 돌려줍니다.
 *
 * @param {string | null} raw - 저장된 JSON 문자열
 * @returns {Record<string, boolean>} 그룹 ID → 펼침 여부
 *
 * @example
 * parseAdminNavOpenState('{"content":true}'); // => { content: true }
 * parseAdminNavOpenState("broken"); // => {}
 */
export function parseAdminNavOpenState(raw: string | null): Record<string, boolean> {
  if (!raw) return {};
  try {
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
      return {};
    }
    const result: Record<string, boolean> = {};
    for (const [key, value] of Object.entries(parsed)) {
      if (typeof value === "boolean") {
        result[key] = value;
      }
    }
    return result;
  } catch {
    return {};
  }
}
