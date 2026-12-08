import "server-only";

import { FieldValue, type Timestamp } from "firebase-admin/firestore";
import { getAdminDb } from "@/infrastructure/firebase/admin";
import { COLLECTIONS, DOCUMENT_IDS, getSubCollection } from "@/infrastructure/firebase/collections";
import type { PreRegistration, PreRegistrationField } from "@/domain/entities";
import { assertDocumentId, assertPlainObject } from "./adminWrites";

/**
 * 사전등록 신청 — Server Action으로 내보낼 수 있도록 submittedAt을 epoch ms로 바꾼 형태
 */
export type PreRegistrationRecord = Omit<PreRegistration, "submittedAt"> & {
  submittedAtMillis: number | null;
};

/**
 * 사전등록 목록 조회 조건
 */
export interface PreRegistrationFilters {
  generation?: number;
  search?: string;
  sortBy?: "submittedAt" | "name";
  sortOrder?: "asc" | "desc";
}

/**
 * 모집 상세 저장 입력 (값이 있는 필드만 저장)
 */
export interface RecruitmentDetailInput {
  deadlineAt?: Date;
  applyGuideMd?: string;
  otLocationMd?: string;
  otGuideMd?: string;
  feeAmount?: number;
  feeDetailMd?: string;
  bankAccountText?: string;
  feeDescriptionMd?: string;
  firstMeetingAt?: Date;
  regularMeetingsMd?: string;
  activityScheduleMd?: string;
  meetingGuideMd?: string;
  contactPhone?: string;
  contactEmail?: string;
  kakaoMessageTemplate?: string;
}

/** 모집 상세에서 값이 있을 때만 그대로 저장하는 문자열·숫자 필드 */
const RECRUITMENT_DETAIL_FIELDS = [
  "applyGuideMd",
  "otLocationMd",
  "otGuideMd",
  "feeAmount",
  "feeDetailMd",
  "bankAccountText",
  "feeDescriptionMd",
  "regularMeetingsMd",
  "activityScheduleMd",
  "meetingGuideMd",
  "contactPhone",
  "contactEmail",
  "kakaoMessageTemplate",
] as const satisfies readonly (keyof RecruitmentDetailInput)[];

/**
 * OT 일정 입력
 */
export interface OTScheduleInput {
  round: number;
  dateAt: Date;
  timeText: string;
  locationText: string;
  note?: string;
}

function assertGeneration(generation: unknown): number {
  if (typeof generation !== "number" || !Number.isInteger(generation) || generation < 1) {
    throw new Error("기수가 올바르지 않습니다.");
  }
  return generation;
}

function withoutUndefined(data: object): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(assertPlainObject(data))) {
    if (value !== undefined) result[key] = value;
  }
  return result;
}

/**
 * 모집·사전등록 Repository — 서버 전용 (Firebase Admin SDK)
 *
 * 사전등록 신청자 정보(개인정보)의 조회·삭제와 모집 설정 쓰기를 담당합니다.
 */
export class RecruitmentServerRepository {
  private get db() {
    return getAdminDb();
  }

  private get siteConfigRef() {
    return this.db.collection(COLLECTIONS.SITE_CONFIG).doc(DOCUMENT_IDS.SITE_CONFIG_MAIN);
  }

  private otSchedulesRef(generation: number) {
    return this.db.collection(getSubCollection.otSchedules(assertGeneration(generation)));
  }

  // ==================== 모집 설정 (siteConfig) ====================

  /**
   * 새 기수 모집을 엽니다.
   *
   * @param {number} generation - 모집 기수
   * @param {string} formLink - 컴퓨터과학과 지원서 링크
   * @param {string} formLinkOther - 그 외 학과 지원서 링크
   */
  async openRecruitment(generation: number, formLink: string, formLinkOther: string): Promise<void> {
    await this.siteConfigRef.update({
      isRecruitmentOpen: true,
      recruitmentGeneration: assertGeneration(generation),
      recruitmentFormLink: formLink,
      recruitmentFormLinkOther: formLinkOther,
      updatedAt: FieldValue.serverTimestamp(),
    });
  }

  /**
   * 모집 중인 기수의 지원서 링크만 수정합니다.
   *
   * @param {string} formLink - 컴퓨터과학과 지원서 링크
   * @param {string} formLinkOther - 그 외 학과 지원서 링크
   */
  async updateFormLinks(formLink: string, formLinkOther: string): Promise<void> {
    await this.siteConfigRef.update({
      recruitmentFormLink: formLink,
      recruitmentFormLinkOther: formLinkOther,
      updatedAt: FieldValue.serverTimestamp(),
    });
  }

  /**
   * 모집을 마감합니다.
   */
  async closeRecruitment(): Promise<void> {
    await this.siteConfigRef.update({
      isRecruitmentOpen: false,
      updatedAt: FieldValue.serverTimestamp(),
    });
  }

  // ==================== 모집 상세 ====================

  /**
   * 모집 상세 정보를 병합 저장합니다. 값이 있는 필드만 저장합니다.
   *
   * @param {number} generation - 기수 (문서 ID)
   * @param {RecruitmentDetailInput} data - 저장할 필드
   */
  async saveDetail(generation: number, data: RecruitmentDetailInput): Promise<void> {
    const gen = assertGeneration(generation);
    const input = assertPlainObject(data) as RecruitmentDetailInput;
    const updateData: Record<string, unknown> = {
      generation: gen,
      updatedAt: FieldValue.serverTimestamp(),
    };

    if (input.deadlineAt) updateData.deadlineAt = input.deadlineAt;
    if (input.firstMeetingAt) updateData.firstMeetingAt = input.firstMeetingAt;
    for (const field of RECRUITMENT_DETAIL_FIELDS) {
      if (input[field] !== undefined) updateData[field] = input[field];
    }

    await this.db
      .collection(COLLECTIONS.RECRUITMENTS)
      .doc(String(gen))
      .set(updateData, { merge: true });
  }

  /**
   * OT 일정을 추가합니다.
   *
   * @param {number} generation - 기수
   * @param {OTScheduleInput} data - OT 일정
   * @returns {Promise<string>} 생성된 문서 ID
   */
  async addOTSchedule(generation: number, data: OTScheduleInput): Promise<string> {
    const ref = await this.otSchedulesRef(generation).add({
      round: data.round,
      dateAt: data.dateAt,
      timeText: data.timeText,
      locationText: data.locationText,
      note: data.note || "",
    });
    return ref.id;
  }

  /**
   * OT 일정을 수정합니다. 값이 있는 필드만 수정합니다.
   *
   * @param {number} generation - 기수
   * @param {string} otId - OT 일정 문서 ID
   * @param {Partial<OTScheduleInput>} data - 수정할 필드
   */
  async updateOTSchedule(
    generation: number,
    otId: string,
    data: Partial<OTScheduleInput>
  ): Promise<void> {
    const updateData: Record<string, unknown> = {};
    if (data.round !== undefined) updateData.round = data.round;
    if (data.dateAt) updateData.dateAt = data.dateAt;
    if (data.timeText !== undefined) updateData.timeText = data.timeText;
    if (data.locationText !== undefined) updateData.locationText = data.locationText;
    if (data.note !== undefined) updateData.note = data.note;

    await this.otSchedulesRef(generation).doc(assertDocumentId(otId)).update(updateData);
  }

  /**
   * OT 일정을 삭제합니다.
   *
   * @param {number} generation - 기수
   * @param {string} otId - OT 일정 문서 ID
   */
  async deleteOTSchedule(generation: number, otId: string): Promise<void> {
    await this.otSchedulesRef(generation).doc(assertDocumentId(otId)).delete();
  }

  // ==================== 사전등록 신청 (개인정보) ====================

  /**
   * 사전등록 신청자 목록을 조회합니다.
   *
   * @param {PreRegistrationFilters} [filters] - 기수·이름 검색·정렬 조건
   * @returns {Promise<PreRegistrationRecord[]>} 신청자 목록
   */
  async listPreRegistrations(filters?: PreRegistrationFilters): Promise<PreRegistrationRecord[]> {
    let query: FirebaseFirestore.Query = this.db.collection(COLLECTIONS.PRE_REGISTRATIONS);
    if (filters?.generation) {
      query = query.where("generation", "==", filters.generation);
    }
    const sortField = filters?.sortBy === "name" ? "name" : "submittedAt";
    const sortDirection = filters?.sortOrder === "asc" ? "asc" : "desc";
    query = query.orderBy(sortField, sortDirection);

    const snapshot = await query.get();
    const search = filters?.search?.toLowerCase();
    const results: PreRegistrationRecord[] = [];
    for (const doc of snapshot.docs) {
      const { submittedAt, ...rest } = doc.data() as Omit<PreRegistration, "id" | "submittedAt"> & {
        submittedAt?: Timestamp;
      };
      if (search && !String(rest.name ?? "").toLowerCase().includes(search)) continue;
      results.push({
        id: doc.id,
        ...rest,
        submittedAtMillis: submittedAt?.toMillis() ?? null,
      });
    }
    return results;
  }

  /**
   * 사전등록 신청이 있는 기수 목록을 내림차순으로 반환합니다.
   *
   * @returns {Promise<number[]>} 기수 목록
   */
  async listGenerations(): Promise<number[]> {
    const snapshot = await this.db.collection(COLLECTIONS.PRE_REGISTRATIONS).select("generation").get();
    const generations = new Set<number>();
    for (const doc of snapshot.docs) {
      const generation = doc.get("generation");
      if (typeof generation === "number" && generation) generations.add(generation);
    }
    return [...generations].sort((a, b) => b - a);
  }

  /**
   * 사전등록 신청을 삭제합니다.
   *
   * @param {string} id - 신청 문서 ID
   */
  async deletePreRegistration(id: string): Promise<void> {
    await this.db.collection(COLLECTIONS.PRE_REGISTRATIONS).doc(assertDocumentId(id)).delete();
  }

  // ==================== 사전등록 폼 필드 ====================

  private get formFieldsRef() {
    return this.db.collection(COLLECTIONS.PRE_REGISTRATION_FORM_FIELDS);
  }

  /**
   * 폼 필드를 추가합니다. undefined 값은 저장하지 않습니다.
   *
   * @param {Omit<PreRegistrationField, "id">} data - 폼 필드
   * @returns {Promise<string>} 생성된 문서 ID
   */
  async addFormField(data: Omit<PreRegistrationField, "id">): Promise<string> {
    const ref = await this.formFieldsRef.add(withoutUndefined(data));
    return ref.id;
  }

  /**
   * 폼 필드를 수정합니다. undefined 값은 저장하지 않습니다.
   *
   * @param {string} id - 폼 필드 문서 ID
   * @param {Partial<Omit<PreRegistrationField, "id">>} data - 수정할 필드
   */
  async updateFormField(id: string, data: Partial<Omit<PreRegistrationField, "id">>): Promise<void> {
    await this.formFieldsRef.doc(assertDocumentId(id)).update(withoutUndefined(data));
  }

  /**
   * 폼 필드를 삭제합니다.
   *
   * @param {string} id - 폼 필드 문서 ID
   */
  async deleteFormField(id: string): Promise<void> {
    await this.formFieldsRef.doc(assertDocumentId(id)).delete();
  }

  /**
   * 폼 필드 순서를 일괄 변경합니다.
   *
   * @param {readonly { id: string; order: number }[]} orders - 필드별 순서
   */
  async updateFormFieldsOrder(orders: readonly { id: string; order: number }[]): Promise<void> {
    const batch = this.db.batch();
    for (const { id, order } of orders) {
      batch.update(this.formFieldsRef.doc(assertDocumentId(id)), { order });
    }
    await batch.commit();
  }
}

export const recruitmentServerRepository = new RecruitmentServerRepository();
