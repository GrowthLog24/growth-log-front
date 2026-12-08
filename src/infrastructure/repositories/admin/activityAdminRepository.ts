import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  where,
  orderBy,
} from "firebase/firestore";
import { db, COLLECTIONS } from "@/infrastructure/firebase";
import { toActionPayload } from "@/infrastructure/firebase/actionPayload";
import {
  addActivityAction,
  deleteActivityAction,
  updateActivityAction,
} from "@/app/admin/_actions/content";
import type {
  Activity,
  ActivityCategory,
  ProjectActivity,
  StudyActivity,
  GrowthLogActivity,
  LectureActivity,
  GrowthTalkActivity,
  ClubActivity,
} from "@/domain/entities";

/**
 * 활동 기록 관리자 Repository
 *
 * 조회는 클라이언트 SDK, 쓰기는 Server Action(서버 권한 검증)으로 처리합니다.
 */
export class ActivityAdminRepository {
  private collectionRef = collection(db, COLLECTIONS.ACTIVITIES);

  /**
   * 전체 활동 목록 조회
   */
  async getAllActivities(): Promise<Activity[]> {
    const q = query(this.collectionRef, orderBy("createdAt", "desc"));
    const snapshot = await getDocs(q);
    return snapshot.docs.map((doc) => ({
      id: doc.id,
      ...doc.data(),
    })) as Activity[];
  }

  /**
   * 카테고리별 활동 목록 조회
   */
  async getActivitiesByCategory(category: ActivityCategory): Promise<Activity[]> {
    const q = query(
      this.collectionRef,
      where("category", "==", category),
      orderBy("createdAt", "desc")
    );
    const snapshot = await getDocs(q);
    return snapshot.docs.map((doc) => ({
      id: doc.id,
      ...doc.data(),
    })) as Activity[];
  }

  /**
   * 활동 상세 조회
   */
  async getActivity(id: string): Promise<Activity | null> {
    const docRef = doc(this.collectionRef, id);
    const snapshot = await getDoc(docRef);
    if (!snapshot.exists()) return null;
    return { id: snapshot.id, ...snapshot.data() } as Activity;
  }

  // ==================== 쓰기 (Server Action) ====================
  // 날짜(Date)·Timestamp는 toActionPayload로 Date로 넘기고, 서버에서 Timestamp로 저장합니다.

  private add<T extends object>(category: ActivityCategory, data: T): Promise<string> {
    return addActivityAction(category, toActionPayload(data) as Record<string, unknown>);
  }

  private async update<T extends object>(id: string, data: T): Promise<void> {
    await updateActivityAction(id, toActionPayload(data) as Record<string, unknown>);
  }

  // ==================== 프로젝트 ====================

  async addProject(data: Omit<ProjectActivity, "id" | "category" | "createdAt" | "updatedAt">): Promise<string> {
    return this.add("project", data);
  }

  async updateProject(id: string, data: Partial<Omit<ProjectActivity, "id" | "category" | "createdAt" | "updatedAt">>): Promise<void> {
    await this.update(id, data);
  }

  // ==================== 학사 스터디 ====================

  async addStudy(data: Omit<StudyActivity, "id" | "category" | "createdAt" | "updatedAt">): Promise<string> {
    return this.add("study", data);
  }

  async updateStudy(id: string, data: Partial<Omit<StudyActivity, "id" | "category" | "createdAt" | "updatedAt">>): Promise<void> {
    await this.update(id, data);
  }

  // ==================== 성장일지 ====================

  async addGrowthLog(data: Omit<GrowthLogActivity, "id" | "category" | "createdAt" | "updatedAt">): Promise<string> {
    return this.add("growth-log", data);
  }

  async updateGrowthLog(id: string, data: Partial<Omit<GrowthLogActivity, "id" | "category" | "createdAt" | "updatedAt">>): Promise<void> {
    await this.update(id, data);
  }

  // ==================== 전문가 특강 ====================

  async addLecture(data: Omit<LectureActivity, "id" | "category" | "createdAt" | "updatedAt" | "lectureDate"> & { lectureDate: Date }): Promise<string> {
    return this.add("lecture", data);
  }

  async updateLecture(id: string, data: Partial<Omit<LectureActivity, "id" | "category" | "createdAt" | "updatedAt" | "lectureDate"> & { lectureDate?: Date }>): Promise<void> {
    await this.update(id, data);
  }

  // ==================== 그로스톡 ====================

  async addGrowthTalk(data: Omit<GrowthTalkActivity, "id" | "category" | "createdAt" | "updatedAt" | "eventDate"> & { eventDate: Date }): Promise<string> {
    return this.add("growth-talk", data);
  }

  async updateGrowthTalk(id: string, data: Partial<Omit<GrowthTalkActivity, "id" | "category" | "createdAt" | "updatedAt" | "eventDate"> & { eventDate?: Date }>): Promise<void> {
    await this.update(id, data);
  }

  // ==================== 클럽 활동 ====================

  async addClub(data: Omit<ClubActivity, "id" | "category" | "createdAt" | "updatedAt">): Promise<string> {
    return this.add("club", data);
  }

  async updateClub(id: string, data: Partial<Omit<ClubActivity, "id" | "category" | "createdAt" | "updatedAt">>): Promise<void> {
    await this.update(id, data);
  }

  // ==================== 공통 ====================

  /**
   * 활동 삭제
   */
  async deleteActivity(id: string): Promise<void> {
    await deleteActivityAction(id);
  }

  /**
   * 활성화/비활성화 토글
   */
  async toggleActive(id: string, isActive: boolean): Promise<void> {
    await this.update(id, { isActive });
  }
}

export const activityAdminRepository = new ActivityAdminRepository();
