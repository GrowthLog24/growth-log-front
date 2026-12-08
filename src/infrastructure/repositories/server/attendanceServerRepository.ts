import "server-only";

import { FieldValue } from "firebase-admin/firestore";
import { getAdminDb } from "@/infrastructure/firebase/admin";
import { COLLECTIONS } from "@/infrastructure/firebase/collections";
import type { Attendance, AttendanceStatus } from "@/domain/entities";
import { assertDocumentId } from "./adminWrites";

/** 허용하는 출결 상태 */
const ATTENDANCE_STATUSES: readonly AttendanceStatus[] = ["present", "late", "excused", "absent"];

/**
 * 출결 상태 값이 올바른지 확인합니다.
 *
 * @param {unknown} status - 검사할 상태
 * @returns {AttendanceStatus} 검증된 상태
 * @throws {Error} 허용하지 않는 상태인 경우
 */
export function assertAttendanceStatus(status: unknown): AttendanceStatus {
  if (!ATTENDANCE_STATUSES.includes(status as AttendanceStatus)) {
    throw new Error("출결 상태가 올바르지 않습니다.");
  }
  return status as AttendanceStatus;
}

/**
 * 출결 문서 ID (`${meetingId}_${memberId}`) — 클라이언트 buildAttendanceId와 같은 규칙
 */
function attendanceId(meetingId: string, memberId: string): string {
  return assertDocumentId(`${assertDocumentId(meetingId)}_${assertDocumentId(memberId)}`);
}

/**
 * 출결 Repository — 서버 전용 (Firebase Admin SDK)
 *
 * 결석("absent")은 문서를 남기지 않고 삭제합니다. (기록 없음 = 결석으로 집계)
 */
export class AttendanceServerRepository {
  private get collectionRef() {
    return getAdminDb().collection(COLLECTIONS.ATTENDANCES);
  }

  /**
   * 회차별 출결 기록을 조회합니다.
   *
   * @param {string} meetingId - 정기모임 회차 문서 ID
   * @returns {Promise<Attendance[]>} 해당 회차의 출결 기록
   */
  async getByMeetingId(meetingId: string): Promise<Attendance[]> {
    const snapshot = await this.collectionRef.where("meetingId", "==", meetingId).get();

    const records: Attendance[] = [];
    for (const doc of snapshot.docs) {
      records.push({ id: doc.id, ...doc.data() } as Attendance);
    }
    return records;
  }

  /**
   * 한 회원의 특정 회차 출결 상태를 조회합니다.
   *
   * @param {string} meetingId - 회차 문서 ID
   * @param {string} memberId - 회원 문서 ID
   * @returns {Promise<AttendanceStatus | null>} 출결 상태 (기록 없으면 null)
   */
  async getStatus(meetingId: string, memberId: string): Promise<AttendanceStatus | null> {
    const snapshot = await this.collectionRef.doc(attendanceId(meetingId, memberId)).get();
    if (!snapshot.exists) return null;
    return (snapshot.get("status") as AttendanceStatus | undefined) ?? null;
  }

  /**
   * 회차 출결을 일괄 저장합니다.
   *
   * @param {{ id: string; generation: number; round: number }} meeting - 회차 정보 (비정규화 필드)
   * @param {readonly { memberId: string; status: AttendanceStatus }[]} inputs - 회원별 출결 상태
   */
  async saveMany(
    meeting: { id: string; generation: number; round: number },
    inputs: readonly { memberId: string; status: AttendanceStatus }[]
  ): Promise<void> {
    if (inputs.length === 0) return;

    const db = getAdminDb();
    const batch = db.batch();
    for (const input of inputs) {
      const ref = this.collectionRef.doc(attendanceId(meeting.id, input.memberId));
      const status = assertAttendanceStatus(input.status);
      if (status === "absent") {
        batch.delete(ref);
        continue;
      }
      batch.set(
        ref,
        {
          meetingId: meeting.id,
          memberId: input.memberId,
          generation: meeting.generation,
          round: meeting.round,
          status,
          createdAt: FieldValue.serverTimestamp(),
          updatedAt: FieldValue.serverTimestamp(),
        },
        { merge: true }
      );
    }
    await batch.commit();
  }

  /**
   * 한 회원의 여러 회차 출결을 일괄 저장합니다.
   *
   * @param {string} memberId - 회원 문서 ID
   * @param {readonly { meetingId: string; generation: number; round: number; status: AttendanceStatus }[]} inputs - 회차별 출결 상태
   */
  async saveManyForMember(
    memberId: string,
    inputs: readonly { meetingId: string; generation: number; round: number; status: AttendanceStatus }[]
  ): Promise<void> {
    if (inputs.length === 0) return;

    const db = getAdminDb();
    const batch = db.batch();
    for (const input of inputs) {
      const ref = this.collectionRef.doc(attendanceId(input.meetingId, memberId));
      const status = assertAttendanceStatus(input.status);
      if (status === "absent") {
        batch.delete(ref);
        continue;
      }
      batch.set(
        ref,
        {
          meetingId: input.meetingId,
          memberId,
          generation: input.generation,
          round: input.round,
          status,
          createdAt: FieldValue.serverTimestamp(),
          updatedAt: FieldValue.serverTimestamp(),
        },
        { merge: true }
      );
    }
    await batch.commit();
  }

  /**
   * 기존 출결 기록의 상태만 일괄 변경합니다. createdAt(체크인 시각)은 유지합니다.
   *
   * @param {string} meetingId - 회차 문서 ID
   * @param {readonly { memberId: string; status: AttendanceStatus }[]} updates - 회원별 목표 상태
   */
  async updateStatuses(
    meetingId: string,
    updates: readonly { memberId: string; status: AttendanceStatus }[]
  ): Promise<void> {
    if (updates.length === 0) return;

    const db = getAdminDb();
    const batch = db.batch();
    for (const update of updates) {
      batch.set(
        this.collectionRef.doc(attendanceId(meetingId, update.memberId)),
        { status: assertAttendanceStatus(update.status), updatedAt: FieldValue.serverTimestamp() },
        { merge: true }
      );
    }
    await batch.commit();
  }
}

export const attendanceServerRepository = new AttendanceServerRepository();
