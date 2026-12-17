import "server-only";

import { FieldValue } from "firebase-admin/firestore";
import { getAdminDb } from "@/infrastructure/firebase/admin";
import { COLLECTIONS } from "@/infrastructure/firebase/collections";
import type { Meeting, MeetingType } from "@/domain/entities";
import { assertDocumentId } from "./adminWrites";

/**
 * 회차 저장 입력
 */
export interface MeetingInput {
  generation: number;
  round: number;
  type: MeetingType;
  title: string;
  meetingDate: Date;
  isActive: boolean;
}

/**
 * 정기모임 회차 Repository — 서버 전용 (Firebase Admin SDK)
 */
export class MeetingServerRepository {
  private get db() {
    return getAdminDb();
  }

  private get collectionRef() {
    return this.db.collection(COLLECTIONS.MEETINGS);
  }

  /**
   * 회차를 조회합니다.
   *
   * @param {string} id - 회차 문서 ID
   * @returns {Promise<Meeting | null>} 회차 (없으면 null)
   */
  async getById(id: string): Promise<Meeting | null> {
    const snapshot = await this.collectionRef.doc(assertDocumentId(id)).get();
    if (!snapshot.exists) return null;
    return { id: snapshot.id, ...snapshot.data() } as Meeting;
  }

  /**
   * 최근 회차를 모임 일자 내림차순으로 조회합니다.
   *
   * @param {number} limit - 가져올 개수 (1 이상)
   * @returns {Promise<Meeting[]>} 회차 목록
   * @throws {Error} limit이 1보다 작은 경우
   */
  async listRecent(limit: number): Promise<Meeting[]> {
    if (limit < 1) {
      throw new Error("limit must be greater than 0");
    }
    const snapshot = await this.collectionRef.orderBy("meetingDate", "desc").limit(limit).get();
    const result: Meeting[] = [];
    for (const doc of snapshot.docs) {
      result.push({ id: doc.id, ...doc.data() } as Meeting);
    }
    return result;
  }

  /**
   * 회차를 추가합니다.
   *
   * @param {MeetingInput} data - 회차 정보
   * @returns {Promise<string>} 생성된 문서 ID
   */
  async create(data: MeetingInput): Promise<string> {
    const ref = await this.collectionRef.add({
      generation: data.generation,
      round: data.round,
      type: data.type,
      title: data.title,
      meetingDate: data.meetingDate,
      isActive: data.isActive,
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });
    return ref.id;
  }

  /**
   * 회차를 수정합니다. 기수·회차 번호가 바뀌면 출결 기록의 비정규화 필드도 갱신합니다.
   *
   * @param {string} id - 회차 문서 ID
   * @param {Partial<MeetingInput>} data - 수정할 필드
   */
  async update(id: string, data: Partial<MeetingInput>): Promise<void> {
    const { meetingDate, ...rest } = data;
    await this.collectionRef.doc(assertDocumentId(id)).update({
      ...rest,
      ...(meetingDate ? { meetingDate } : {}),
      updatedAt: FieldValue.serverTimestamp(),
    });

    if (data.round !== undefined || data.generation !== undefined) {
      await this.syncAttendanceFields(id, { round: data.round, generation: data.generation });
    }
  }

  /**
   * 회차와 연결된 출결 기록을 함께 삭제합니다.
   *
   * @param {string} id - 회차 문서 ID
   */
  async delete(id: string): Promise<void> {
    const meetingId = assertDocumentId(id);
    const attendances = await this.db
      .collection(COLLECTIONS.ATTENDANCES)
      .where("meetingId", "==", meetingId)
      .get();

    const batch = this.db.batch();
    for (const doc of attendances.docs) {
      batch.delete(doc.ref);
    }
    batch.delete(this.collectionRef.doc(meetingId));
    await batch.commit();
  }

  private async syncAttendanceFields(
    meetingId: string,
    fields: { round?: number; generation?: number }
  ): Promise<void> {
    const snapshot = await this.db
      .collection(COLLECTIONS.ATTENDANCES)
      .where("meetingId", "==", meetingId)
      .get();
    if (snapshot.empty) return;

    const batch = this.db.batch();
    for (const doc of snapshot.docs) {
      batch.update(doc.ref, {
        ...(fields.round !== undefined ? { round: fields.round } : {}),
        ...(fields.generation !== undefined ? { generation: fields.generation } : {}),
        updatedAt: FieldValue.serverTimestamp(),
      });
    }
    await batch.commit();
  }
}

export const meetingServerRepository = new MeetingServerRepository();
