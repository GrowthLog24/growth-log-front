import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  orderBy,
  Timestamp,
} from "firebase/firestore";
import { db, COLLECTIONS, DOCUMENT_IDS, getSubCollection } from "@/infrastructure/firebase";
import type {
  SiteConfig,
  PreRegistration,
  PreRegistrationField,
  Recruitment,
  OTSchedule,
} from "@/domain/entities";
import {
  addOTScheduleAction,
  addPreRegistrationFormFieldAction,
  closeRecruitmentAction,
  deleteOTScheduleAction,
  deletePreRegistrationAction,
  deletePreRegistrationFormFieldAction,
  listPreRegistrationGenerationsAction,
  listPreRegistrationsAction,
  openRecruitmentAction,
  saveRecruitmentDetailAction,
  updateOTScheduleAction,
  updatePreRegistrationFormFieldAction,
  updatePreRegistrationFormFieldsOrderAction,
  updateRecruitmentFormLinksAction,
} from "@/app/admin/_actions/members";

/**
 * 모집/사전신청 통합 관리자 Repository
 *
 * - 공개 정보(모집 설정·상세·OT 일정·폼 필드) 조회: 클라이언트 SDK
 * - 사전등록 신청자(개인정보) 조회와 모든 쓰기: Server Action(서버 권한 검증)
 */
export class RecruitmentAdminRepository {
  private formFieldsRef = collection(db, COLLECTIONS.PRE_REGISTRATION_FORM_FIELDS);
  private siteConfigRef = doc(db, COLLECTIONS.SITE_CONFIG, DOCUMENT_IDS.SITE_CONFIG_MAIN);

  // ==================== 모집 설정 ====================

  /**
   * 모집 설정 조회
   */
  async getRecruitmentSettings(): Promise<{
    isOpen: boolean;
    generation: number;
    formLink: string;
    formLinkOther: string;
    currentGeneration: number;
  } | null> {
    const snapshot = await getDoc(this.siteConfigRef);
    if (!snapshot.exists()) return null;

    const data = snapshot.data() as SiteConfig;
    return {
      isOpen: data.isRecruitmentOpen ?? false,
      generation: data.recruitmentGeneration ?? data.currentGeneration + 1,
      formLink: data.recruitmentFormLink ?? "",
      formLinkOther: data.recruitmentFormLinkOther ?? "",
      currentGeneration: data.currentGeneration,
    };
  }

  /**
   * 모집 활성화 (새 기수 모집 시작)
   *
   * @param generation - 모집 기수
   * @param formLink - 방송대 컴퓨터과학과 지원서 링크
   * @param formLinkOther - 방송대 그 외 학과 지원서 링크
   */
  async openRecruitment(
    generation: number,
    formLink: string,
    formLinkOther: string
  ): Promise<void> {
    await openRecruitmentAction(generation, formLink, formLinkOther);
  }

  /**
   * 모집 중인 기수의 지원서 링크만 수정
   *
   * @param formLink - 방송대 컴퓨터과학과 지원서 링크
   * @param formLinkOther - 방송대 그 외 학과 지원서 링크
   */
  async updateRecruitmentFormLinks(
    formLink: string,
    formLinkOther: string
  ): Promise<void> {
    await updateRecruitmentFormLinksAction(formLink, formLinkOther);
  }

  /**
   * 모집 비활성화
   */
  async closeRecruitment(): Promise<void> {
    await closeRecruitmentAction();
  }

  // ==================== 모집 상세 정보 ====================

  /**
   * 모집 상세 정보 조회
   */
  async getRecruitmentDetail(generation: number): Promise<Recruitment | null> {
    const docRef = doc(db, COLLECTIONS.RECRUITMENTS, String(generation));
    const snapshot = await getDoc(docRef);
    if (!snapshot.exists()) return null;

    const data = snapshot.data();

    // OT 일정 가져오기
    const otSchedulesRef = collection(db, getSubCollection.otSchedules(generation));
    const otQuery = query(otSchedulesRef, orderBy("round", "asc"));
    const otSnapshot = await getDocs(otQuery);
    const otSchedules = otSnapshot.docs.map((doc) => ({
      id: doc.id,
      ...doc.data(),
    })) as OTSchedule[];

    return {
      id: snapshot.id,
      ...data,
      otSchedules,
    } as Recruitment;
  }

  /**
   * 모집 상세 정보 저장/수정 (값이 있는 필드만 저장)
   */
  async saveRecruitmentDetail(
    generation: number,
    data: {
      // 섹션 1: 신입회원 가입 안내
      deadlineAt?: Date;
      applyGuideMd?: string;
      // 섹션 2: OT 안내
      otLocationMd?: string;
      otGuideMd?: string;
      // 섹션 3: 등록 입금 안내
      feeAmount?: number;
      feeDetailMd?: string;
      bankAccountText?: string;
      feeDescriptionMd?: string;
      // 섹션 4: 정기 모임 안내
      firstMeetingAt?: Date;
      regularMeetingsMd?: string;
      activityScheduleMd?: string;
      meetingGuideMd?: string;
      // 기타
      contactPhone?: string;
      contactEmail?: string;
      kakaoMessageTemplate?: string;
    }
  ): Promise<void> {
    await saveRecruitmentDetailAction(generation, data);
  }

  /**
   * OT 일정 추가
   */
  async addOTSchedule(
    generation: number,
    data: {
      round: number;
      dateAt: Date;
      timeText: string;
      locationText: string;
      note?: string;
    }
  ): Promise<string> {
    return addOTScheduleAction(generation, data);
  }

  /**
   * OT 일정 수정
   */
  async updateOTSchedule(
    generation: number,
    otId: string,
    data: {
      round?: number;
      dateAt?: Date;
      timeText?: string;
      locationText?: string;
      note?: string;
    }
  ): Promise<void> {
    await updateOTScheduleAction(generation, otId, data);
  }

  /**
   * OT 일정 삭제
   */
  async deleteOTSchedule(generation: number, otId: string): Promise<void> {
    await deleteOTScheduleAction(generation, otId);
  }

  // ==================== 사전등록 신청 (개인정보 — 서버 조회) ====================

  /**
   * 사전등록 신청자 목록 조회
   */
  async getPreRegistrations(filters?: {
    generation?: number;
    search?: string;
    sortBy?: "submittedAt" | "name";
    sortOrder?: "asc" | "desc";
  }): Promise<PreRegistration[]> {
    const records = await listPreRegistrationsAction(filters);
    const results: PreRegistration[] = [];
    for (const { submittedAtMillis, ...rest } of records) {
      results.push({
        ...rest,
        submittedAt:
          submittedAtMillis === null
            ? (undefined as unknown as Timestamp)
            : Timestamp.fromMillis(submittedAtMillis),
      });
    }
    return results;
  }

  /**
   * 사전등록 신청 삭제
   */
  async deletePreRegistration(id: string): Promise<void> {
    await deletePreRegistrationAction(id);
  }

  /**
   * 전체 기수 목록 조회 (필터용)
   */
  async getAvailableGenerations(): Promise<number[]> {
    return listPreRegistrationGenerationsAction();
  }

  // ==================== 사전등록 신청 폼 필드 ====================

  /**
   * 폼 필드 목록 조회
   */
  async getPreRegistrationFormFields(): Promise<PreRegistrationField[]> {
    const q = query(this.formFieldsRef, orderBy("order", "asc"));
    const snapshot = await getDocs(q);
    return snapshot.docs.map((doc) => ({
      id: doc.id,
      ...doc.data(),
    })) as PreRegistrationField[];
  }

  /**
   * 폼 필드 조회
   */
  async getPreRegistrationFormField(id: string): Promise<PreRegistrationField | null> {
    const docRef = doc(this.formFieldsRef, id);
    const snapshot = await getDoc(docRef);
    if (!snapshot.exists()) return null;
    return { id: snapshot.id, ...snapshot.data() } as PreRegistrationField;
  }

  /**
   * 폼 필드 추가 (undefined 값은 저장하지 않음)
   */
  async addPreRegistrationFormField(data: Omit<PreRegistrationField, "id">): Promise<string> {
    return addPreRegistrationFormFieldAction(data);
  }

  /**
   * 폼 필드 수정 (undefined 값은 저장하지 않음)
   */
  async updatePreRegistrationFormField(
    id: string,
    data: Partial<Omit<PreRegistrationField, "id">>
  ): Promise<void> {
    await updatePreRegistrationFormFieldAction(id, data);
  }

  /**
   * 폼 필드 삭제
   */
  async deletePreRegistrationFormField(id: string): Promise<void> {
    await deletePreRegistrationFormFieldAction(id);
  }

  /**
   * 폼 필드 순서 일괄 변경
   */
  async updatePreRegistrationFormFieldsOrder(
    fieldOrders: { id: string; order: number }[]
  ): Promise<void> {
    await updatePreRegistrationFormFieldsOrderAction(fieldOrders);
  }
}

export const recruitmentAdminRepository = new RecruitmentAdminRepository();
