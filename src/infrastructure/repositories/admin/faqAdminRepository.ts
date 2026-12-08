import { collection, getDocs, query, orderBy, where } from "firebase/firestore";
import { db, COLLECTIONS } from "@/infrastructure/firebase";
import type { FAQ } from "@/domain/entities";
import { toActionPayload } from "@/infrastructure/firebase/actionPayload";
import {
  createFAQAction,
  createFAQWithAutoOrderAction,
  deleteFAQAction,
  updateFAQAction,
  updateFAQsOrderAction,
} from "@/app/admin/_actions/content";

type FAQInput = Omit<FAQ, "id" | "updatedAt">;
type FAQCreateInput = Omit<FAQInput, "order">;

/**
 * FAQ 관리자 Repository
 *
 * 조회는 클라이언트 SDK, 쓰기는 Server Action(서버 권한 검증)으로 처리합니다.
 */
export class FAQAdminRepository {
  private faqsRef = collection(db, COLLECTIONS.FAQS);

  /**
   * 모든 FAQ 조회 (관리자용 - 비활성화 포함)
   */
  async getAllFAQs(): Promise<FAQ[]> {
    const q = query(this.faqsRef, orderBy("category"), orderBy("order"));
    const snapshot = await getDocs(q);
    return snapshot.docs.map((doc) => ({
      id: doc.id,
      ...doc.data(),
    })) as FAQ[];
  }

  /**
   * FAQ 생성
   */
  async createFAQ(data: FAQInput): Promise<string> {
    return createFAQAction(toActionPayload(data));
  }

  /**
   * FAQ 수정
   */
  async updateFAQ(id: string, data: Partial<FAQInput>): Promise<void> {
    await updateFAQAction(id, toActionPayload(data));
  }

  /**
   * FAQ 삭제
   */
  async deleteFAQ(id: string): Promise<void> {
    await deleteFAQAction(id);
  }

  /**
   * 활성 상태 토글
   */
  async toggleActive(id: string, isActive: boolean): Promise<void> {
    await this.updateFAQ(id, { isActive });
  }

  /**
   * 카테고리별 FAQ 조회
   */
  async getFAQsByCategory(category: string): Promise<FAQ[]> {
    const q = query(
      this.faqsRef,
      where("category", "==", category),
      orderBy("order", "asc")
    );
    const snapshot = await getDocs(q);
    return snapshot.docs.map((doc) => ({
      id: doc.id,
      ...doc.data(),
    })) as FAQ[];
  }

  /**
   * FAQ 생성 (카테고리 안에서 순서 자동 지정, 서버에서 계산)
   */
  async createFAQWithAutoOrder(data: FAQCreateInput): Promise<string> {
    return createFAQWithAutoOrderAction(toActionPayload(data));
  }

  /**
   * FAQ 순서 일괄 업데이트
   */
  async updateFAQsOrder(faqOrders: { id: string; order: number }[]): Promise<void> {
    await updateFAQsOrderAction(faqOrders);
  }
}

export const faqAdminRepository = new FAQAdminRepository();
