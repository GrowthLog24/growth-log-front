import "server-only";

import { FieldValue } from "firebase-admin/firestore";
import { getAdminDb } from "@/infrastructure/firebase/admin";
import { COLLECTIONS } from "@/infrastructure/firebase/collections";
import { assertDocumentId, assertPlainObject } from "./adminWrites";

/**
 * 행사 Repository — 서버 전용 (Firebase Admin SDK)
 */
export class EventServerRepository {
  private get collectionRef() {
    return getAdminDb().collection(COLLECTIONS.EVENTS);
  }

  /**
   * 행사를 생성합니다.
   *
   * @param {object} data - 행사 데이터 (id·시각 필드 제외)
   * @returns {Promise<string>} 생성된 문서 ID
   */
  async create(data: object): Promise<string> {
    const ref = this.collectionRef.doc();
    await ref.set({
      ...assertPlainObject(data),
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });
    return ref.id;
  }

  /**
   * 행사를 병합 저장합니다 (문서가 없으면 생성).
   *
   * @param {string} id - 행사 문서 ID
   * @param {object} data - 저장할 필드
   */
  async update(id: string, data: object): Promise<void> {
    await this.collectionRef
      .doc(assertDocumentId(id))
      .set(
        { ...assertPlainObject(data), updatedAt: FieldValue.serverTimestamp() },
        { merge: true }
      );
  }

  /**
   * 행사를 삭제합니다.
   *
   * @param {string} id - 행사 문서 ID
   */
  async delete(id: string): Promise<void> {
    await this.collectionRef.doc(assertDocumentId(id)).delete();
  }
}

export const eventServerRepository = new EventServerRepository();
