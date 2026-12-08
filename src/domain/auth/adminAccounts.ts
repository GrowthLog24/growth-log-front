import type { UserRole } from "@/domain/entities";

/**
 * 어드민에 로그인할 수 있는 역할
 *
 * - admin: 모든 메뉴 + 관리자 계정 관리
 * - editor: 관리자 계정 관리를 제외한 모든 메뉴
 */
export const ADMIN_ACCOUNT_ROLES = ["admin", "editor"] as const;

/** 어드민 로그인 가능 역할 */
export type AdminAccountRole = (typeof ADMIN_ACCOUNT_ROLES)[number];

/** 역할 표시 이름 */
export const USER_ROLE_LABELS: Readonly<Record<UserRole, string>> = {
  admin: "관리자",
  editor: "운영진",
  viewer: "로그인 불가",
};

/**
 * 관리자 계정 목록 항목 (Server Action → 클라이언트 전달용, 직렬화 가능한 값만)
 */
export interface AdminAccountSummary {
  email: string;
  name: string;
  image: string | null;
  role: UserRole;
  /** 생성 시각 (ISO 문자열, 없으면 null) */
  createdAt: string | null;
}

/** 이메일 형식 (로컬파트@도메인.최상위도메인) */
const EMAIL_PATTERN = /^[^\s@/]+@[^\s@/]+\.[^\s@/]+$/;

/**
 * 값이 어드민 로그인 가능 역할인지 확인합니다.
 *
 * @param {unknown} value - 검사할 값
 * @returns {boolean} admin 또는 editor면 true
 *
 * @example
 * isAdminAccountRole("editor"); // => true
 * isAdminAccountRole("viewer"); // => false
 */
export function isAdminAccountRole(value: unknown): value is AdminAccountRole {
  return ADMIN_ACCOUNT_ROLES.includes(value as AdminAccountRole);
}

/**
 * 이메일을 비교·저장용으로 정규화합니다 (앞뒤 공백 제거, 소문자).
 *
 * users 컬렉션은 이메일을 문서 ID로 쓰므로, 같은 계정이 대소문자 차이로
 * 두 문서가 되지 않도록 저장 전에 반드시 정규화합니다.
 *
 * @param {string} email - 입력 이메일
 * @returns {string} 정규화된 이메일
 *
 * @example
 * normalizeEmail("  Foo@Gmail.com "); // => "foo@gmail.com"
 */
export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

/**
 * 이메일 형식이 올바른지 확인합니다. 정규화된 값을 넘겨야 합니다.
 *
 * `/`는 Firestore 문서 경로를 바꾸므로 허용하지 않습니다.
 *
 * @param {string} email - 정규화된 이메일
 * @returns {boolean} 형식이 올바르면 true
 *
 * @example
 * isValidEmail("foo@gmail.com"); // => true
 * isValidEmail("foo"); // => false
 */
export function isValidEmail(email: string): boolean {
  return email.length <= 254 && EMAIL_PATTERN.test(email);
}
