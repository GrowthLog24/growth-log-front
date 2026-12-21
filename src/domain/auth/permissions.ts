import type { UserRole } from "@/domain/entities";

/**
 * 관리자 쓰기 권한 그룹
 *
 * 어드민 화면을 성격별로 묶은 단위입니다. Server Action은 자신이 속한 그룹의
 * 권한을 확인한 뒤에만 데이터를 변경합니다.
 *
 * - content: 커뮤니티 블로그, 활동 기록, 수상 내역, 멤버 후기, 공지사항, FAQ, 월별 일정
 * - operations: 정기모임·출결, 행사 타임테이블, 해커톤
 * - members: 멤버 관리, 모집·사전등록
 * - promotion: 홍보물 QR
 * - siteSettings: CTA 버튼, 홈 팝업, 사이트 정보
 * - accounts: 관리자 계정 관리 (admin 전용)
 */
export type AdminPermissionGroup =
  | "content"
  | "operations"
  | "members"
  | "promotion"
  | "siteSettings"
  | "accounts";

/**
 * 그룹별로 쓰기를 허용하는 역할
 *
 * 관리자 계정 관리(accounts)만 admin 전용이고, 나머지는 로그인 가능한 역할
 * (admin, editor) 모두에게 열어 둡니다. 그룹별로 권한을 좁히려면 이 표만 수정합니다.
 */
export const ADMIN_PERMISSIONS: Readonly<
  Record<AdminPermissionGroup, readonly UserRole[]>
> = {
  content: ["admin", "editor"],
  operations: ["admin", "editor"],
  members: ["admin", "editor"],
  promotion: ["admin", "editor"],
  siteSettings: ["admin", "editor"],
  accounts: ["admin"],
};

/**
 * 역할이 해당 그룹의 쓰기 권한을 가졌는지 확인합니다.
 *
 * @param {UserRole | null | undefined} role - 사용자 역할 (세션에 없으면 null/undefined)
 * @param {AdminPermissionGroup} group - 권한 그룹
 * @returns {boolean} 허용되면 true
 *
 * @example
 * hasAdminPermission("editor", "content"); // => true
 * hasAdminPermission(undefined, "content"); // => false
 */
export function hasAdminPermission(
  role: UserRole | null | undefined,
  group: AdminPermissionGroup
): boolean {
  if (!role) return false;
  return ADMIN_PERMISSIONS[group].includes(role);
}
