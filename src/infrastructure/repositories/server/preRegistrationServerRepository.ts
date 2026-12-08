import "server-only";

import { FieldValue } from "firebase-admin/firestore";
import { getAdminDb } from "@/infrastructure/firebase/admin";
import { COLLECTIONS } from "@/infrastructure/firebase/collections";
import type { PreRegistration } from "@/domain/entities";

/**
 * 사전등록 제출 입력
 */
export interface PreRegistrationSubmitInput {
  generation: number;
  name: string;
  formData: Record<string, string>;
}

/**
 * 사전등록 Repository — 서버 전용 (Firebase Admin SDK)
 */
export class PreRegistrationServerRepository {
  private get collectionRef() {
    return getAdminDb().collection(COLLECTIONS.PRE_REGISTRATIONS);
  }

  /**
   * 다음 순번(seq)을 계산합니다. 문서가 없으면 1입니다.
   */
  private async getNextSeq(): Promise<number> {
    const snapshot = await this.collectionRef.orderBy("seq", "desc").limit(1).get();
    if (snapshot.empty) return 1;
    const last = snapshot.docs[0].data() as PreRegistration;
    return (last.seq || 0) + 1;
  }

  /**
   * 사전등록을 저장합니다.
   *
   * @param {PreRegistrationSubmitInput} data - 기수, 이름, 폼 응답
   * @returns {Promise<string>} 생성된 문서 ID
   * @throws {Error} 저장에 실패한 경우
   */
  async submitPreRegistration(data: PreRegistrationSubmitInput): Promise<string> {
    try {
      const nextSeq = await this.getNextSeq();
      const docRef = await this.collectionRef.add({
        seq: nextSeq,
        generation: data.generation,
        name: data.name,
        formData: data.formData,
        submittedAt: FieldValue.serverTimestamp(),
      });
      return docRef.id;
    } catch (error) {
      console.error("Failed to submit pre-registration:", error);
      throw new Error("사전등록 제출에 실패했습니다.");
    }
  }
}

export const preRegistrationServerRepository = new PreRegistrationServerRepository();
