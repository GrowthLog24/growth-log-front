import "server-only";

import { getAdminDb } from "@/infrastructure/firebase/admin";
import { COLLECTIONS } from "@/infrastructure/firebase/collections";
import type { Member } from "@/domain/entities";

/**
 * 멤버 Repository — 서버 전용 (Firebase Admin SDK)
 */
export class MemberServerRepository {
  /**
   * ID로 멤버를 조회합니다.
   *
   * @param {string} id - 멤버 문서 ID
   * @returns {Promise<Member | null>} 멤버 (없으면 null)
   */
  async findById(id: string): Promise<Member | null> {
    const snapshot = await getAdminDb()
      .collection(COLLECTIONS.MEMBERS)
      .doc(id)
      .get();
    if (!snapshot.exists) return null;
    return { id: snapshot.id, ...snapshot.data() } as Member;
  }
}

export const memberServerRepository = new MemberServerRepository();
