import "server-only";

import { FieldValue } from "firebase-admin/firestore";
import { getAdminDb } from "@/infrastructure/firebase/admin";

/**
 * Server Action에서 쓰는 Firestore 쓰기 헬퍼 (Firebase Admin SDK)
 *
 * 컬렉션 이름은 반드시 Server Action 코드에서 상수로 지정합니다.
 * 클라이언트가 보낸 값을 컬렉션 이름으로 쓰지 않습니다.
 */

/** 문서 생성 시 자동으로 붙일 시각 필드 */
export interface TimestampFields {
  createdAt?: boolean;
  updatedAt?: boolean;
}

/**
 * 클라이언트가 보낸 문서 ID가 단일 문서를 가리키는지 확인합니다.
 *
 * Admin SDK는 `/`가 들어간 ID를 하위 경로로 해석하므로, 다른 컬렉션의 하위 문서에
 * 쓰는 것을 막기 위해 검사합니다.
 *
 * @param {unknown} id - 검사할 문서 ID
 * @returns {string} 검증된 문서 ID
 * @throws {Error} 문서 ID 형식이 올바르지 않은 경우
 */
export function assertDocumentId(id: unknown): string {
  if (
    typeof id !== "string" ||
    id.length === 0 ||
    id.length > 1500 ||
    id.includes("/") ||
    id === "." ||
    id === ".." ||
    /^__.*__$/.test(id)
  ) {
    throw new Error("문서 ID가 올바르지 않습니다.");
  }
  return id;
}

/**
 * 클라이언트가 보낸 저장 데이터가 일반 객체인지 확인합니다.
 *
 * @param {unknown} data - 검사할 데이터
 * @returns {Record<string, unknown>} 검증된 데이터
 * @throws {Error} 객체가 아닌 경우
 */
export function assertPlainObject(data: unknown): Record<string, unknown> {
  if (typeof data !== "object" || data === null || Array.isArray(data)) {
    throw new Error("저장할 데이터 형식이 올바르지 않습니다.");
  }
  return data as Record<string, unknown>;
}

function timestamps(fields: TimestampFields): Record<string, FieldValue> {
  const result: Record<string, FieldValue> = {};
  if (fields.createdAt) result.createdAt = FieldValue.serverTimestamp();
  if (fields.updatedAt) result.updatedAt = FieldValue.serverTimestamp();
  return result;
}

/**
 * 새 문서를 추가합니다.
 *
 * @param {string} collection - 컬렉션 이름
 * @param {Record<string, unknown>} data - 저장할 데이터
 * @param {TimestampFields} fields - 서버 시각으로 채울 필드 (기본: createdAt, updatedAt)
 * @returns {Promise<string>} 생성된 문서 ID
 */
export async function addDocument(
  collection: string,
  data: Record<string, unknown>,
  fields: TimestampFields = { createdAt: true, updatedAt: true }
): Promise<string> {
  const ref = await getAdminDb()
    .collection(collection)
    .add({ ...assertPlainObject(data), ...timestamps(fields) });
  return ref.id;
}

/**
 * 문서를 부분 수정합니다.
 *
 * @param {string} collection - 컬렉션 이름
 * @param {string} id - 문서 ID
 * @param {Record<string, unknown>} data - 수정할 필드
 * @param {boolean} touchUpdatedAt - updatedAt을 서버 시각으로 갱신할지 (기본 true)
 */
export async function updateDocument(
  collection: string,
  id: string,
  data: Record<string, unknown>,
  touchUpdatedAt = true
): Promise<void> {
  await getAdminDb()
    .collection(collection)
    .doc(assertDocumentId(id))
    .update({ ...assertPlainObject(data), ...timestamps({ updatedAt: touchUpdatedAt }) });
}

/**
 * 문서를 지정한 ID로 통째로 저장합니다 (덮어쓰기).
 *
 * @param {string} collection - 컬렉션 이름
 * @param {string} id - 문서 ID
 * @param {Record<string, unknown>} data - 저장할 데이터
 */
export async function setDocument(
  collection: string,
  id: string,
  data: Record<string, unknown>
): Promise<void> {
  await getAdminDb()
    .collection(collection)
    .doc(assertDocumentId(id))
    .set(assertPlainObject(data));
}

/**
 * 문서를 지정한 ID로 병합 저장합니다 (없으면 생성). updatedAt을 서버 시각으로 갱신합니다.
 *
 * @param {string} collection - 컬렉션 이름
 * @param {string} id - 문서 ID
 * @param {object} data - 저장할 필드
 */
export async function mergeDocument(
  collection: string,
  id: string,
  data: object
): Promise<void> {
  await getAdminDb()
    .collection(collection)
    .doc(assertDocumentId(id))
    .set({ ...assertPlainObject(data), ...timestamps({ updatedAt: true }) }, { merge: true });
}

/**
 * 문서를 삭제합니다.
 *
 * @param {string} collection - 컬렉션 이름
 * @param {string} id - 문서 ID
 */
export async function deleteDocument(collection: string, id: string): Promise<void> {
  await getAdminDb().collection(collection).doc(assertDocumentId(id)).delete();
}

/**
 * 여러 문서를 한 번에 부분 수정합니다 (배치, 500건 이하).
 *
 * @param {string} collection - 컬렉션 이름
 * @param {readonly { id: string; data: Record<string, unknown> }[]} updates - 문서별 수정 내용
 * @param {boolean} touchUpdatedAt - updatedAt을 서버 시각으로 갱신할지 (기본 true)
 */
export async function batchUpdateDocuments(
  collection: string,
  updates: readonly { id: string; data: Record<string, unknown> }[],
  touchUpdatedAt = true
): Promise<void> {
  const db = getAdminDb();
  const batch = db.batch();
  for (const { id, data } of updates) {
    batch.update(db.collection(collection).doc(assertDocumentId(id)), {
      ...assertPlainObject(data),
      ...timestamps({ updatedAt: touchUpdatedAt }),
    });
  }
  await batch.commit();
}

/**
 * 여러 문서를 지정한 ID로 한 번에 덮어씁니다 (배치, 500건 이하).
 *
 * @param {string} collection - 컬렉션 이름
 * @param {readonly { id: string; data: Record<string, unknown> }[]} docs - 저장할 문서
 */
export async function batchSetDocuments(
  collection: string,
  docs: readonly { id: string; data: Record<string, unknown> }[]
): Promise<void> {
  const db = getAdminDb();
  const batch = db.batch();
  for (const { id, data } of docs) {
    batch.set(db.collection(collection).doc(assertDocumentId(id)), assertPlainObject(data));
  }
  await batch.commit();
}

/**
 * 숫자 필드의 최댓값을 조회합니다. 문서가 없으면 null을 반환합니다.
 *
 * @param {string} collection - 컬렉션 이름
 * @param {string} field - 숫자 필드 이름
 * @param {{ field: string; value: unknown }} [filter] - 같은 값으로 거를 조건
 * @returns {Promise<number | null>} 최댓값
 */
export async function getMaxNumber(
  collection: string,
  field: string,
  filter?: { field: string; value: unknown }
): Promise<number | null> {
  let query: FirebaseFirestore.Query = getAdminDb().collection(collection);
  if (filter) query = query.where(filter.field, "==", filter.value);
  const snapshot = await query.get();

  let max: number | null = null;
  for (const doc of snapshot.docs) {
    const value = doc.get(field);
    if (typeof value === "number" && (max === null || value > max)) {
      max = value;
    }
  }
  return max;
}
