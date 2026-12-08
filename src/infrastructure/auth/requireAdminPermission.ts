import "server-only";

import { auth } from "@/auth";
import { hasAdminPermission, type AdminPermissionGroup } from "@/domain/auth/permissions";

/**
 * 관리자 권한이 없을 때 던지는 에러
 */
export class AdminPermissionError extends Error {
  constructor(group: AdminPermissionGroup) {
    super(`관리자 권한이 없습니다 (${group})`);
    this.name = "AdminPermissionError";
  }
}

/**
 * 현재 로그인한 사용자가 그룹의 쓰기 권한을 가졌는지 확인합니다.
 *
 * Server Action의 첫 줄에서 호출합니다. 세션 콜백이 매 호출마다 Firestore의
 * 최신 role을 읽어 오므로, role 변경이 바로 반영됩니다.
 *
 * @param {AdminPermissionGroup} group - 권한 그룹
 * @returns {Promise<string>} 로그인한 사용자 이메일 (감사 로그 등에 사용)
 * @throws {AdminPermissionError} 로그인하지 않았거나 권한이 없는 경우
 */
export async function requireAdminPermission(group: AdminPermissionGroup): Promise<string> {
  const session = await auth();
  const email = session?.user?.email;
  if (!email || !hasAdminPermission(session.user.role, group)) {
    throw new AdminPermissionError(group);
  }
  return email;
}
