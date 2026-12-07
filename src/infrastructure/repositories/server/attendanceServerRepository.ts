import "server-only";

import { getAdminDb } from "@/infrastructure/firebase/admin";
import { COLLECTIONS } from "@/infrastructure/firebase/collections";
import type { Attendance } from "@/domain/entities";

/**
 * 출결 Repository — 서버 전용 (Firebase Admin SDK)
 */
export class AttendanceServerRepository {
  /**
   * 회차별 출결 기록을 조회합니다.
   *
   * @param {string} meetingId - 정기모임 회차 문서 ID
   * @returns {Promise<Attendance[]>} 해당 회차의 출결 기록
   */
  async getByMeetingId(meetingId: string): Promise<Attendance[]> {
    const snapshot = await getAdminDb()
      .collection(COLLECTIONS.ATTENDANCES)
      .where("meetingId", "==", meetingId)
      .get();

    const records: Attendance[] = [];
    for (const doc of snapshot.docs) {
      records.push({ id: doc.id, ...doc.data() } as Attendance);
    }
    return records;
  }
}

export const attendanceServerRepository = new AttendanceServerRepository();
