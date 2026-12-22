/**
 * 방송대 홍보 운영 시트(Google Sheets) → Firestore(knouBoards / knouCampaigns / knouPostings) 1회 가져오기
 *
 * 시트의 1~7차 기록은 모두 6기 신입 모집 홍보라 `6기 · 신입 모집` 홍보 묶음으로 넣습니다 (2026-12-22 결정).
 *
 * 미리보기 (DB 접근 없음):
 *   node --no-warnings --experimental-strip-types scripts/import-knou-boards.mts
 *
 * 실제 저장 (.env.local 의 FIREBASE_ADMIN_* 사용):
 *   node --no-warnings --experimental-strip-types --env-file=.env.local scripts/import-knou-boards.mts --apply
 *
 * 이미 게시판 문서가 있으면 멈춥니다. 시트 내용으로 덮어쓰려면 --force 를 함께 붙입니다.
 * 문서 ID가 고정(`department-1`, `6-recruit`, `department-1_6-recruit_r3` 등)이라 다시 실행해도 중복으로 쌓이지 않습니다.
 */
import { cert, initializeApp } from "firebase-admin/app";
import { FieldValue, getFirestore } from "firebase-admin/firestore";
import { fetchGoogleSheetsBoardSnapshot } from "../src/infrastructure/external/knouBoards/googleSheets.ts";
import {
  campaignDocId,
  campaignLabel,
  isKnouUrl,
  splitBoardsForStorage,
  type KnouCampaignDoc,
} from "../src/domain/knouPromotion/records.ts";
import { readAdminCredentials } from "../src/infrastructure/firebase/adminCredentials.ts";

const COLLECTIONS = { BOARDS: "knouBoards", CAMPAIGNS: "knouCampaigns", POSTINGS: "knouPostings" } as const;
const SHEET_CAMPAIGN: KnouCampaignDoc = { cohort: 6, kind: "신입 모집", kindDetail: "" };
const campaignId = campaignDocId(SHEET_CAMPAIGN);
const BATCH_LIMIT = 450;

const apply = process.argv.includes("--apply");
const force = process.argv.includes("--force");

const snapshot = await fetchGoogleSheetsBoardSnapshot();
const { boards, postings } = splitBoardsForStorage(snapshot.boards, campaignId);

console.log(`홍보 묶음: ${campaignLabel(SHEET_CAMPAIGN)} (${campaignId})`);
console.log(`시트: 게시판 ${boards.length}곳, 차수 ${snapshot.postRounds.join(", ") || "없음"}, 게시 기록 ${postings.length}건`);
console.log(`  학과 ${boards.filter((b) => b.data.type === "학과").length} · 지역대학 ${boards.filter((b) => b.data.type === "지역대학").length}`);

// 어드민 편집 화면은 방송대 https 주소만 저장하므로, 그렇지 않은 값은 미리 알려 둡니다.
const warnings: string[] = [];
for (const { id, data } of boards) {
  if (data.boardUrl && !isKnouUrl(data.boardUrl)) warnings.push(`${id} 게시판 링크: ${data.boardUrl}`);
  if (data.homepageUrl && !isKnouUrl(data.homepageUrl)) warnings.push(`${id} 대표 홈페이지: ${data.homepageUrl}`);
}
for (const { id, data } of postings) {
  if (data.postUrl && !isKnouUrl(data.postUrl)) warnings.push(`${id} 게시글 링크: ${data.postUrl}`);
}
if (warnings.length > 0) {
  console.log(`\n⚠️ 방송대 https 주소가 아닌 값 ${warnings.length}건 (그대로 가져오지만, 어드민에서 그 게시판을 저장하려면 고쳐야 합니다)`);
  for (const line of warnings) console.log(`  - ${line}`);
}

console.log("\n예시 (처음 2곳):");
for (const { id, data } of boards.slice(0, 2)) {
  const count = postings.filter((posting) => posting.data.boardId === id).length;
  console.log(`  ${id}  ${data.type} · ${data.name} · ${data.boardName} · 기록 ${count}건`);
}

if (!apply) {
  console.log("\n미리보기만 했습니다. 저장하려면 --env-file=.env.local 과 --apply 를 붙여 다시 실행하세요.");
  process.exit(0);
}

let credentials;
try {
  credentials = readAdminCredentials();
} catch (error) {
  console.error(`${(error as Error).message}\n--env-file=.env.local 로 실행해 주세요.`);
  process.exit(1);
}
const db = getFirestore(initializeApp({ credential: cert(credentials), projectId: credentials.projectId }));

const existing = await db.collection(COLLECTIONS.BOARDS).limit(1).get();
if (!existing.empty && !force) {
  console.error(`\n${COLLECTIONS.BOARDS} 에 이미 문서가 있어 멈췄습니다. 시트 내용으로 덮어쓰려면 --force 를 붙이세요.`);
  process.exit(1);
}

const writes: Array<{ collection: string; id: string; data: Record<string, unknown> }> = [
  { collection: COLLECTIONS.CAMPAIGNS, id: campaignId, data: { ...SHEET_CAMPAIGN, createdAt: FieldValue.serverTimestamp() } },
];
for (const { id, data } of boards) {
  writes.push({ collection: COLLECTIONS.BOARDS, id, data: { ...data, createdAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp() } });
}
for (const { id, data } of postings) {
  writes.push({ collection: COLLECTIONS.POSTINGS, id, data: { ...data, recordedBy: "sheet-import", updatedAt: FieldValue.serverTimestamp() } });
}

for (let start = 0; start < writes.length; start += BATCH_LIMIT) {
  const batch = db.batch();
  for (const write of writes.slice(start, start + BATCH_LIMIT)) {
    batch.set(db.collection(write.collection).doc(write.id), write.data);
  }
  await batch.commit();
}

console.log(`\n저장 완료: ${COLLECTIONS.CAMPAIGNS} 1건, ${COLLECTIONS.BOARDS} ${boards.length}건, ${COLLECTIONS.POSTINGS} ${postings.length}건`);
