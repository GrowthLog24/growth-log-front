"use server";

/**
 * 관리자 계정 그룹 Server Action (권한 그룹: accounts, admin 전용)
 *
 * users/{email} 문서의 조회·생성·역할 변경·삭제를 서버(Firebase Admin SDK)에서 처리합니다.
 * 로그인은 Google 계정으로 하고, 이 컬렉션에 admin/editor 역할로 등록된 이메일만 통과합니다.
 *
 * 입력 오류(중복, 형식, 본인 계정 변경)는 예외 대신 `{ ok: false, error }`로 돌려줍니다.
 * 배포 환경에서는 Server Action 예외 메시지가 클라이언트에 전달되지 않기 때문입니다.
 *
 * ⚠️ 이 파일의 모든 export 함수는 외부에서 직접 호출할 수 있는 엔드포인트입니다.
 *    반드시 첫 줄에서 `requireAdminPermission("accounts")`를 호출해야 합니다.
 */

import { requireAdminPermission } from "@/infrastructure/auth/requireAdminPermission";
import { userServerRepository } from "@/infrastructure/repositories/server/userServerRepository";
import {
  isAdminAccountRole,
  isValidEmail,
  normalizeEmail,
  type AdminAccountRole,
  type AdminAccountSummary,
} from "@/domain/auth/adminAccounts";
import type { User } from "@/domain/entities";

const GROUP = "accounts";

/** 계정 변경 결과 */
export type AccountActionResult = { ok: true } | { ok: false; error: string };

/** 본인 계정을 바꾸려 할 때의 안내 (본인 강등·삭제로 관리자가 사라지는 것을 막음) */
const SELF_CHANGE_ERROR = "본인 계정의 역할은 바꾸거나 삭제할 수 없습니다.";

/** Firestore 사용자 문서를 클라이언트 전달용 값으로 바꿉니다. */
function toSummary(user: User): AdminAccountSummary {
  return {
    email: user.email,
    name: user.name ?? "",
    image: user.image ?? null,
    role: user.role,
    createdAt: user.createdAt?.toDate?.().toISOString() ?? null,
  };
}

/** 새로 추가할 이메일을 정규화·검증합니다. 잘못되면 null. */
function parseNewEmail(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const email = normalizeEmail(value);
  return isValidEmail(email) ? email : null;
}

/**
 * 기존 계정의 이메일(문서 ID)을 검증합니다. 잘못되면 null.
 *
 * 콘솔에서 직접 만든 문서는 ID에 대문자가 있을 수 있으므로 정규화하지 않고
 * 목록에서 받은 값을 그대로 씁니다.
 */
function parseExistingEmail(value: unknown): string | null {
  return typeof value === "string" && isValidEmail(value) ? value : null;
}

/** 대상이 지금 로그인한 본인 계정인지 확인합니다. */
function isSelf(target: string, actorEmail: string): boolean {
  return normalizeEmail(target) === normalizeEmail(actorEmail);
}

/** 관리자 계정 목록 조회 */
export async function listAdminAccountsAction(): Promise<AdminAccountSummary[]> {
  await requireAdminPermission(GROUP);
  const users = await userServerRepository.listUsers();
  return users.map(toSummary);
}

/** 관리자 계정 추가 */
export async function addAdminAccountAction(
  email: string,
  role: AdminAccountRole
): Promise<AccountActionResult> {
  await requireAdminPermission(GROUP);

  const target = parseNewEmail(email);
  if (!target) return { ok: false, error: "이메일 형식이 올바르지 않습니다." };
  if (!isAdminAccountRole(role)) return { ok: false, error: "역할이 올바르지 않습니다." };

  const existing = await userServerRepository.getUserByEmail(target);
  if (existing) {
    return { ok: false, error: "이미 등록된 이메일입니다. 목록에서 역할을 바꿔 주세요." };
  }

  // 이름·프로필 사진은 첫 Google 로그인 때 채워집니다.
  await userServerRepository.createUser({ email: target, name: "", role });
  return { ok: true };
}

/** 관리자 계정 역할 변경 */
export async function updateAdminAccountRoleAction(
  email: string,
  role: AdminAccountRole
): Promise<AccountActionResult> {
  const actorEmail = await requireAdminPermission(GROUP);

  const target = parseExistingEmail(email);
  if (!target) return { ok: false, error: "이메일 형식이 올바르지 않습니다." };
  if (!isAdminAccountRole(role)) return { ok: false, error: "역할이 올바르지 않습니다." };
  if (isSelf(target, actorEmail)) return { ok: false, error: SELF_CHANGE_ERROR };

  const existing = await userServerRepository.getUserByEmail(target);
  if (!existing) return { ok: false, error: "등록되지 않은 계정입니다." };

  await userServerRepository.updateUser(target, { role });
  return { ok: true };
}

/** 관리자 계정 삭제 */
export async function deleteAdminAccountAction(email: string): Promise<AccountActionResult> {
  const actorEmail = await requireAdminPermission(GROUP);

  const target = parseExistingEmail(email);
  if (!target) return { ok: false, error: "이메일 형식이 올바르지 않습니다." };
  if (isSelf(target, actorEmail)) return { ok: false, error: SELF_CHANGE_ERROR };

  await userServerRepository.deleteUser(target);
  return { ok: true };
}
