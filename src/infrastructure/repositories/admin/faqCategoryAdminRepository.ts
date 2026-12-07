import { collection, getDocs, query, orderBy } from "firebase/firestore";
import { db, COLLECTIONS } from "@/infrastructure/firebase";
import type { FAQCategoryItem } from "@/domain/entities";
import {
  addFAQCategoryAction,
  deleteFAQCategoryAction,
  updateFAQCategoryAction,
  updateFAQCategoryOrderAction,
} from "@/app/admin/_actions/content";

/**
 * FAQ 카테고리 관리 Repository
 *
 * 조회는 클라이언트 SDK, 쓰기는 Server Action(서버 권한 검증)으로 처리합니다.
 */
export const faqCategoryAdminRepository = {
  /**
   * 모든 카테고리 조회
   */
  async getCategories(): Promise<FAQCategoryItem[]> {
    const q = query(
      collection(db, COLLECTIONS.FAQ_CATEGORIES),
      orderBy("order", "asc")
    );
    const snapshot = await getDocs(q);
    return snapshot.docs.map((doc) => ({
      id: doc.id,
      ...doc.data(),
    })) as FAQCategoryItem[];
  },

  /**
   * 카테고리 추가
   */
  async addCategory(name: string, order: number): Promise<string> {
    return addFAQCategoryAction(name, order);
  },

  /**
   * 카테고리 수정
   */
  async updateCategory(id: string, name: string): Promise<void> {
    await updateFAQCategoryAction(id, name);
  },

  /**
   * 카테고리 순서 변경
   */
  async updateCategoryOrder(id: string, order: number): Promise<void> {
    await updateFAQCategoryOrderAction(id, order);
  },

  /**
   * 카테고리 삭제
   */
  async deleteCategory(id: string): Promise<void> {
    await deleteFAQCategoryAction(id);
  },
};
