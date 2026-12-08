/**
 * Firebase Admin SDK 서비스 계정 자격증명
 */
export interface AdminCredentials {
  projectId: string;
  clientEmail: string;
  privateKey: string;
}

/**
 * 자격증명을 읽어 올 환경변수 묶음
 */
export interface AdminCredentialEnv {
  readonly [key: string]: string | undefined;
  FIREBASE_ADMIN_PROJECT_ID?: string;
  FIREBASE_ADMIN_CLIENT_EMAIL?: string;
  FIREBASE_ADMIN_PRIVATE_KEY?: string;
  NEXT_PUBLIC_FIREBASE_PROJECT_ID?: string;
}

/**
 * 환경변수에서 Firebase Admin 서비스 계정 자격증명을 읽습니다.
 *
 * - `FIREBASE_ADMIN_PROJECT_ID`가 없으면 `NEXT_PUBLIC_FIREBASE_PROJECT_ID`를 사용합니다.
 * - Vercel 등에 한 줄로 저장된 private key의 `\n` 이스케이프를 실제 줄바꿈으로 되돌립니다.
 * - 값을 감싼 따옴표가 함께 저장된 경우 제거합니다.
 *
 * @param {AdminCredentialEnv} env - 읽을 환경변수 (기본값: process.env)
 * @returns {AdminCredentials} 서비스 계정 자격증명
 * @throws {Error} 필수 환경변수가 비어 있는 경우 (누락된 변수 이름 포함)
 *
 * @example
 * readAdminCredentials({
 *   FIREBASE_ADMIN_PROJECT_ID: "growth-log",
 *   FIREBASE_ADMIN_CLIENT_EMAIL: "admin@growth-log.iam.gserviceaccount.com",
 *   FIREBASE_ADMIN_PRIVATE_KEY: "-----BEGIN PRIVATE KEY-----\\n...",
 * });
 */
export function readAdminCredentials(
  env: AdminCredentialEnv = process.env
): AdminCredentials {
  const projectId = (
    env.FIREBASE_ADMIN_PROJECT_ID || env.NEXT_PUBLIC_FIREBASE_PROJECT_ID
  )?.trim();
  const clientEmail = env.FIREBASE_ADMIN_CLIENT_EMAIL?.trim();
  const privateKey = normalizePrivateKey(env.FIREBASE_ADMIN_PRIVATE_KEY);

  const missing: string[] = [];
  if (!projectId) missing.push("FIREBASE_ADMIN_PROJECT_ID");
  if (!clientEmail) missing.push("FIREBASE_ADMIN_CLIENT_EMAIL");
  if (!privateKey) missing.push("FIREBASE_ADMIN_PRIVATE_KEY");

  if (!projectId || !clientEmail || !privateKey) {
    throw new Error(
      `Firebase Admin 환경변수가 설정되지 않았습니다: ${missing.join(", ")}`
    );
  }

  return { projectId, clientEmail, privateKey };
}

/**
 * private key 문자열을 PEM 형식으로 정규화합니다.
 */
function normalizePrivateKey(raw: string | undefined): string | undefined {
  if (!raw) return undefined;

  let key = raw.trim();
  if (key.startsWith('"') && key.endsWith('"') && key.length >= 2) {
    key = key.slice(1, -1);
  }
  key = key.replace(/\\n/g, "\n").trim();

  return key || undefined;
}
