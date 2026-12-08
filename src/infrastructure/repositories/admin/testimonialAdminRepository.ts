import { collection, doc, getDoc, getDocs, query, orderBy } from "firebase/firestore";
import { db, COLLECTIONS } from "@/infrastructure/firebase";
import type { Testimonial } from "@/domain/entities";
import { toActionPayload } from "@/infrastructure/firebase/actionPayload";
import {
  createTestimonialAction,
  createTestimonialWithAutoOrderAction,
  deleteTestimonialAction,
  updateTestimonialAction,
} from "@/app/admin/_actions/content";

type TestimonialInput = Omit<Testimonial, "id" | "createdAt" | "updatedAt">;

/**
 * 멤버 후기 관리자 Repository
 *
 * 조회는 클라이언트 SDK, 쓰기는 Server Action(서버 권한 검증)으로 처리합니다.
 */
export class TestimonialAdminRepository {
  private testimonialsRef = collection(db, COLLECTIONS.TESTIMONIALS);

  /**
   * 모든 멤버 후기 조회 (관리자용 - 비활성화 포함)
   */
  async getAllTestimonials(): Promise<Testimonial[]> {
    const q = query(this.testimonialsRef, orderBy("order"));
    const snapshot = await getDocs(q);
    return snapshot.docs.map((doc) => ({
      id: doc.id,
      ...doc.data(),
    })) as Testimonial[];
  }

  /**
   * 단일 멤버 후기 조회
   */
  async getTestimonialById(id: string): Promise<Testimonial | null> {
    const docRef = doc(this.testimonialsRef, id);
    const snapshot = await getDoc(docRef);
    if (!snapshot.exists()) return null;
    return { id: snapshot.id, ...snapshot.data() } as Testimonial;
  }

  /**
   * 다음 순서 반환
   */
  async getNextOrder(): Promise<number> {
    const testimonials = await this.getAllTestimonials();
    if (testimonials.length === 0) return 1;
    return Math.max(...testimonials.map((t) => t.order)) + 1;
  }

  /**
   * 멤버 후기 생성 (순서 자동 지정, 서버에서 계산)
   */
  async createTestimonialWithAutoOrder(
    data: Omit<TestimonialInput, "order">
  ): Promise<string> {
    return createTestimonialWithAutoOrderAction(toActionPayload(data));
  }

  /**
   * 멤버 후기 생성
   */
  async createTestimonial(data: TestimonialInput): Promise<string> {
    return createTestimonialAction(toActionPayload(data));
  }

  /**
   * 멤버 후기 수정
   */
  async updateTestimonial(
    id: string,
    data: Partial<TestimonialInput>
  ): Promise<void> {
    await updateTestimonialAction(id, toActionPayload(data));
  }

  /**
   * 멤버 후기 삭제
   */
  async deleteTestimonial(id: string): Promise<void> {
    await deleteTestimonialAction(id);
  }

  /**
   * 활성 상태 토글
   */
  async toggleActive(id: string, isActive: boolean): Promise<void> {
    await this.updateTestimonial(id, { isActive });
  }
}

export const testimonialAdminRepository = new TestimonialAdminRepository();
