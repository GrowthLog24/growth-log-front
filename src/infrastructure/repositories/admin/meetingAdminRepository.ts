import { collection, getDocs, query, orderBy } from "firebase/firestore";
import { db, COLLECTIONS } from "@/infrastructure/firebase";
import type { Meeting, MeetingType } from "@/domain/entities";
import {
  createMeetingAction,
  deleteMeetingAction,
  updateMeetingAction,
} from "@/app/admin/_actions/operations";

/**
 * 정기모임 회차 관리자 Repository
 *
 * 조회는 클라이언트 SDK, 쓰기는 Server Action(서버 권한 검증)으로 처리합니다.
 */
export class MeetingAdminRepository {
  private collectionRef = collection(db, COLLECTIONS.MEETINGS);

  /**
   * 전체 회차 목록 조회 (기수 내림차순, 회차 내림차순)
   */
  async getAll(): Promise<Meeting[]> {
    const q = query(
      this.collectionRef,
      orderBy("generation", "desc"),
      orderBy("round", "desc")
    );
    const snapshot = await getDocs(q);
    return snapshot.docs.map((doc) => ({
      id: doc.id,
      ...doc.data(),
    })) as Meeting[];
  }

  /**
   * 회차 추가
   */
  async create(data: {
    generation: number;
    round: number;
    type: MeetingType;
    title: string;
    meetingDate: Date;
    isActive: boolean;
  }): Promise<string> {
    return createMeetingAction(data);
  }

  /**
   * 회차 수정
   *
   * 회차 번호가 바뀌면 해당 회차의 출결 기록에 비정규화된 round 값도
   * 서버에서 함께 갱신해 집계가 어긋나지 않도록 합니다.
   */
  async update(
    id: string,
    data: {
      generation?: number;
      round?: number;
      type?: MeetingType;
      title?: string;
      meetingDate?: Date;
      isActive?: boolean;
    }
  ): Promise<void> {
    await updateMeetingAction(id, data);
  }

  /**
   * 회차 삭제 (연결된 출결 기록도 함께 삭제)
   */
  async delete(id: string): Promise<void> {
    await deleteMeetingAction(id);
  }
}

export const meetingAdminRepository = new MeetingAdminRepository();
