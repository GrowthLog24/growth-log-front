import { collection, doc, getDoc, getDocs, query, orderBy } from "firebase/firestore";
import { db, COLLECTIONS } from "@/infrastructure/firebase";
import type { Award } from "@/domain/entities";
import { toActionPayload } from "@/infrastructure/firebase/actionPayload";
import {
  addAwardAction,
  deleteAwardAction,
  updateAwardAction,
} from "@/app/admin/_actions/content";

/**
 * 수상 내역 입력 데이터 (id, 시스템 필드 제외)
 */
type AwardInput = Omit<Award, "id" | "createdAt" | "updatedAt" | "awardDate"> & {
  awardDate: Date;
};

/**
 * Award Admin Repository
 *
 * 조회는 클라이언트 SDK, 쓰기는 Server Action(서버 권한 검증)으로 처리합니다.
 * awardDate(Date)는 서버에서 Firestore Timestamp로 저장됩니다.
 */
export class AwardAdminRepository {
  private collectionRef = collection(db, COLLECTIONS.AWARDS);

  /**
   * 전체 수상 내역 목록 조회 (관리자용)
   */
  async getAllAwards(): Promise<Award[]> {
    const q = query(this.collectionRef, orderBy("order", "asc"));
    const snapshot = await getDocs(q);
    return snapshot.docs.map((doc) => ({
      id: doc.id,
      ...doc.data(),
    })) as Award[];
  }

  /**
   * 수상 내역 상세 조회
   */
  async getAward(id: string): Promise<Award | null> {
    const docRef = doc(this.collectionRef, id);
    const snapshot = await getDoc(docRef);
    if (!snapshot.exists()) return null;
    return { id: snapshot.id, ...snapshot.data() } as Award;
  }

  /**
   * 수상 내역 추가
   */
  async addAward(data: AwardInput): Promise<string> {
    return addAwardAction(toActionPayload(data));
  }

  /**
   * 수상 내역 수정
   */
  async updateAward(
    id: string,
    data: Partial<Omit<AwardInput, "awardDate"> & { awardDate?: Date }>
  ): Promise<void> {
    await updateAwardAction(id, toActionPayload(data));
  }

  /**
   * 수상 내역 삭제
   */
  async deleteAward(id: string): Promise<void> {
    await deleteAwardAction(id);
  }

  /**
   * 활성화/비활성화 토글
   */
  async toggleActive(id: string, isActive: boolean): Promise<void> {
    await updateAwardAction(id, { isActive });
  }
}

export const awardAdminRepository = new AwardAdminRepository();
