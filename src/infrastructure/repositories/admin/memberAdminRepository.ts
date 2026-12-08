import { collection, doc, getDoc, getDocs, query, orderBy } from "firebase/firestore";
import { db, COLLECTIONS } from "@/infrastructure/firebase";
import type { Member, MemberType } from "@/domain/entities";
import {
  createMemberAction,
  deleteMemberAction,
  updateMemberAction,
} from "@/app/admin/_actions/members";

/**
 * 회원 구분 계산
 * 현재기수 - 가입기수 >= 1 이면 정회원, 아니면 신입회원
 */
export function calculateMemberType(
  currentGeneration: number,
  generation: number
): MemberType {
  return currentGeneration - generation >= 1 ? "정회원" : "신입회원";
}

/**
 * 멤버 관리자 Repository
 *
 * 조회는 클라이언트 SDK(공개 프로필 정보), 쓰기는 Server Action(서버 권한 검증)으로 처리합니다.
 */
export class MemberAdminRepository {
  private collectionRef = collection(db, COLLECTIONS.MEMBERS);

  /**
   * 전체 멤버 목록 조회
   */
  async getAll(): Promise<Member[]> {
    const q = query(this.collectionRef, orderBy("generation", "desc"));
    const snapshot = await getDocs(q);
    return snapshot.docs.map((doc) => ({
      id: doc.id,
      ...doc.data(),
    })) as Member[];
  }

  /**
   * 문서 ID로 멤버 조회
   */
  async getById(id: string): Promise<Member | null> {
    const snapshot = await getDoc(doc(this.collectionRef, id));
    if (!snapshot.exists()) return null;
    return { id: snapshot.id, ...snapshot.data() } as Member;
  }

  /**
   * 멤버 추가
   */
  async create(data: {
    memberName: string;
    generation: number;
    memberType: MemberType;
    isActive: boolean;
    profileImageUrl?: string;
    bio?: string;
    field?: string;
  }): Promise<string> {
    return createMemberAction(data);
  }

  /**
   * 멤버 수정
   */
  async update(
    id: string,
    data: {
      memberName?: string;
      generation?: number;
      memberType?: MemberType;
      isActive?: boolean;
      profileImageUrl?: string;
      bio?: string;
      field?: string;
    }
  ): Promise<void> {
    await updateMemberAction(id, data);
  }

  /**
   * 멤버 삭제
   */
  async delete(id: string): Promise<void> {
    await deleteMemberAction(id);
  }
}

export const memberAdminRepository = new MemberAdminRepository();
