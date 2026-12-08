import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  orderBy,
} from "firebase/firestore";
import { db, COLLECTIONS } from "@/infrastructure/firebase";
import type { IPreRegistrationRepository } from "@/domain/repositories";
import type { PreRegistrationConfig, PreRegistrationField } from "@/domain/entities";

/**
 * 사전등록 Repository Firestore 구현체 (클라이언트, 읽기 전용)
 *
 * 제출(쓰기)은 `/api/pre-registration` → `preRegistrationServerRepository`가 담당합니다.
 */
export class PreRegistrationRepository implements IPreRegistrationRepository {
  private formFieldsRef = collection(db, COLLECTIONS.PRE_REGISTRATION_FORM_FIELDS);

  /**
   * 폼 필드 목록 조회
   */
  async getFormFields(): Promise<PreRegistrationField[]> {
    try {
      const q = query(this.formFieldsRef, orderBy("order", "asc"));
      const snapshot = await getDocs(q);
      return snapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      })) as PreRegistrationField[];
    } catch (error) {
      console.error("Failed to fetch form fields:", error);
      return [];
    }
  }

  async getConfigByGeneration(generation: number): Promise<PreRegistrationConfig | null> {
    try {
      const docRef = doc(db, COLLECTIONS.PRE_REGISTRATION_CONFIG, String(generation));
      const snapshot = await getDoc(docRef);

      if (!snapshot.exists()) {
        return null;
      }

      return {
        id: snapshot.id,
        ...snapshot.data(),
      } as PreRegistrationConfig;
    } catch (error) {
      console.error("Failed to fetch pre-registration config:", error);
      return null;
    }
  }
}

export const preRegistrationRepository = new PreRegistrationRepository();
