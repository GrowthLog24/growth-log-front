import "server-only";

import { cert, getApps, initializeApp, type App } from "firebase-admin/app";
import { getFirestore, type Firestore } from "firebase-admin/firestore";
import { readAdminCredentials } from "./adminCredentials";

/**
 * 서버 전용 Firebase Admin SDK 진입점
 *
 * Admin SDK는 Firestore 보안 규칙을 거치지 않으므로 반드시 서버
 * (Route Handler, Server Action, 서버 컴포넌트, NextAuth 콜백)에서만 사용합니다.
 * `server-only` import로 클라이언트 번들에 포함되면 빌드가 실패합니다.
 *
 * 클라이언트 SDK 진입점(`./index.ts`)에서는 의도적으로 re-export 하지 않습니다.
 */

/** 클라이언트 SDK 기본 앱과 구분하기 위한 Admin 앱 이름 */
const ADMIN_APP_NAME = "growth-log-admin";

/**
 * Firebase Admin 앱을 가져오거나 처음 호출될 때 초기화합니다.
 *
 * 모듈 로드 시점이 아닌 호출 시점에 초기화하므로, 환경변수가 없는
 * 빌드 단계에서는 실패하지 않고 실제 사용 시점에 에러를 냅니다.
 *
 * @returns {App} Firebase Admin 앱 인스턴스
 * @throws {Error} Admin 환경변수가 설정되지 않은 경우
 */
export function getAdminApp(): App {
  const existing = getApps().find((app) => app.name === ADMIN_APP_NAME);
  if (existing) return existing;

  const { projectId, clientEmail, privateKey } = readAdminCredentials();

  return initializeApp(
    {
      credential: cert({ projectId, clientEmail, privateKey }),
      projectId,
    },
    ADMIN_APP_NAME
  );
}

/**
 * Admin 권한 Firestore 인스턴스를 반환합니다.
 *
 * @returns {Firestore} 보안 규칙을 우회하는 Firestore 인스턴스
 * @throws {Error} Admin 환경변수가 설정되지 않은 경우
 *
 * @example
 * const snapshot = await getAdminDb().collection(COLLECTIONS.USERS).doc(email).get();
 */
export function getAdminDb(): Firestore {
  return getFirestore(getAdminApp());
}
