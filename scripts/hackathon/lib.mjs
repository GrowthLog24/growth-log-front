/**
 * 해커톤 로컬 스크립트 공용 모듈
 *
 * 실행: node --env-file=.env.local scripts/hackathon/<script>.mjs
 * 서버와 같은 Firebase Admin 서비스 계정(.env.local 의 FIREBASE_ADMIN_*)으로 Firestore에 접근한다.
 */
import { cert, initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { readAdminCredentials } from "../../src/infrastructure/firebase/adminCredentials.ts";
import { resolve as resolvePath } from "node:path";

/** 이번 행사 ID — src/domain/hackathon/constants.ts 의 CURRENT_HACKATHON_ID 와 같아야 한다 */
export const HACKATHON_ID = process.env.HACKATHON_ID || "gl6-2026-11";

export const COLLECTIONS = {
  HACKATHONS: "hackathons",
  SECRETS: "hackathonSecrets",
  SUBMISSIONS: "hackathonSubmissions",
  SCORES: "hackathonScores",
  VOTES: "hackathonVotes",
  MEETINGS: "meetings",
  MEMBERS: "members",
};

/**
 * Admin 권한 Firestore 인스턴스를 만든다. 환경변수가 없으면 즉시 실패한다.
 *
 * @returns {import("firebase-admin/firestore").Firestore}
 */
export function createDb() {
  let credentials;
  try {
    credentials = readAdminCredentials();
  } catch (error) {
    console.error(`${error.message}\n--env-file=.env.local 로 실행해 주세요.`);
    process.exit(1);
  }
  const app = initializeApp({ credential: cert(credentials), projectId: credentials.projectId });
  return getFirestore(app);
}

/**
 * KST 기준 "YYYY-MM-DD HH:mm" 을 epoch ms 로 바꾼다.
 *
 * @param {string} value
 * @returns {number}
 */
export function kst(value) {
  const ms = Date.parse(`${value.replace(" ", "T")}:00+09:00`);
  if (Number.isNaN(ms)) throw new Error(`잘못된 시각: ${value}`);
  return ms;
}

/**
 * 팀 문서 ID (`${hackathonId}_${teamId}`)
 *
 * @param {string} teamId
 * @returns {string}
 */
export function teamDocId(teamId) {
  return `${HACKATHON_ID}_${teamId}`;
}

/** 실제 행사 ID — 이 행사만 hackathon/<teamId>/ 에, 리허설은 hackathon/_<행사ID>/<teamId>/ 에 둔다 */
const REAL_HACKATHON_ID = "gl6-2026-11";

/**
 * 팀 채점 폴더의 절대 경로
 *
 * @param {string} teamId
 * @returns {string}
 */
export function teamDirOf(teamId) {
  const base = HACKATHON_ID === REAL_HACKATHON_ID ? "hackathon" : `hackathon/_${HACKATHON_ID}`;
  return resolvePath(base, teamId);
}
