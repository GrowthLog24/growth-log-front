import { collection, doc, getDocs, getDoc, query, orderBy } from "firebase/firestore";
import { db, COLLECTIONS } from "@/infrastructure/firebase";
import type { Event } from "@/domain/entities";
import { toActionPayload } from "@/infrastructure/firebase/actionPayload";
import {
  createEventAction,
  deleteEventAction,
  updateEventAction,
} from "@/app/admin/_actions/operations";

/**
 * 행사 관리자 Repository
 *
 * 조회는 클라이언트 SDK, 쓰기는 Server Action(서버 권한 검증)으로 처리합니다.
 */
export class EventAdminRepository {
  private collectionRef = collection(db, COLLECTIONS.EVENTS);

  /**
   * 전체 행사 목록 조회
   */
  async getAll(): Promise<Event[]> {
    const q = query(this.collectionRef, orderBy("date", "desc"));
    const snapshot = await getDocs(q);
    return snapshot.docs.map((doc) => ({
      id: doc.id,
      ...doc.data(),
    })) as Event[];
  }

  /**
   * 행사 단건 조회
   */
  async getById(id: string): Promise<Event | null> {
    const docRef = doc(this.collectionRef, id);
    const snapshot = await getDoc(docRef);
    if (!snapshot.exists()) return null;
    return { id: snapshot.id, ...snapshot.data() } as Event;
  }

  /**
   * 행사 생성
   */
  async create(data: Omit<Event, "id" | "createdAt" | "updatedAt">): Promise<string> {
    return createEventAction(toActionPayload(data) as Record<string, unknown>);
  }

  /**
   * 행사 수정 (병합 저장)
   */
  async update(
    id: string,
    data: Partial<Omit<Event, "id" | "createdAt" | "updatedAt">>
  ): Promise<void> {
    await updateEventAction(id, toActionPayload(data) as Record<string, unknown>);
  }

  /**
   * 행사 삭제
   */
  async delete(id: string): Promise<void> {
    await deleteEventAction(id);
  }
}

export const eventAdminRepository = new EventAdminRepository();
