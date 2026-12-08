import { collection, doc, getDoc, getDocs, query, orderBy } from "firebase/firestore";
import { db, COLLECTIONS } from "@/infrastructure/firebase";
import type { CommunityBlog, CommunityBlogPlatform } from "@/domain/entities";
import { toActionPayload } from "@/infrastructure/firebase/actionPayload";
import {
  addCommunityBlogAction,
  deleteCommunityBlogAction,
  updateCommunityBlogAction,
} from "@/app/admin/_actions/content";

/**
 * 커뮤니티 블로그 관리자 Repository
 *
 * 조회는 클라이언트 SDK, 쓰기는 Server Action(서버 권한 검증)으로 처리합니다.
 */
export class CommunityBlogAdminRepository {
  private collectionRef = collection(db, COLLECTIONS.COMMUNITY_BLOGS);

  /**
   * 전체 커뮤니티 블로그 목록 조회 (관리자용)
   */
  async getAllBlogs(): Promise<CommunityBlog[]> {
    const q = query(this.collectionRef, orderBy("publishedAt", "desc"));
    const snapshot = await getDocs(q);
    return snapshot.docs.map((doc) => ({
      id: doc.id,
      ...doc.data(),
    })) as CommunityBlog[];
  }

  /**
   * 커뮤니티 블로그 상세 조회
   */
  async getBlog(id: string): Promise<CommunityBlog | null> {
    const docRef = doc(this.collectionRef, id);
    const snapshot = await getDoc(docRef);
    if (!snapshot.exists()) return null;
    return { id: snapshot.id, ...snapshot.data() } as CommunityBlog;
  }

  /**
   * 커뮤니티 블로그 추가
   */
  async addBlog(data: {
    title: string;
    url: string;
    platform: CommunityBlogPlatform;
    thumbnailUrl: string;
    generation: number;
    publishedAt: Date;
  }): Promise<string> {
    return addCommunityBlogAction(toActionPayload(data));
  }

  /**
   * 커뮤니티 블로그 수정
   */
  async updateBlog(
    id: string,
    data: Partial<{
      title: string;
      url: string;
      platform: CommunityBlogPlatform;
      thumbnailUrl: string;
      generation: number;
      publishedAt: Date;
      order: number;
      isActive: boolean;
    }>
  ): Promise<void> {
    await updateCommunityBlogAction(id, toActionPayload(data));
  }

  /**
   * 커뮤니티 블로그 삭제
   */
  async deleteBlog(id: string): Promise<void> {
    await deleteCommunityBlogAction(id);
  }

  /**
   * 활성화/비활성화 토글
   */
  async toggleActive(id: string, isActive: boolean): Promise<void> {
    await updateCommunityBlogAction(id, { isActive });
  }
}

export const communityBlogAdminRepository = new CommunityBlogAdminRepository();
