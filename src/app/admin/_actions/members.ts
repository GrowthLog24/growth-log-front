"use server";

/**
 * 멤버·모집 그룹 Server Action (권한 그룹: members)
 *
 * 멤버 관리, 모집 열기·마감, 모집 상세·OT 일정, 사전등록 신청자(개인정보) 조회·삭제,
 * 사전등록 폼 필드 관리를 서버(Firebase Admin SDK)에서 처리합니다.
 *
 * ⚠️ 이 파일의 모든 export 함수는 외부에서 직접 호출할 수 있는 엔드포인트입니다.
 *    반드시 첫 줄에서 `requireAdminPermission("members")`를 호출해야 합니다.
 */

import type { MemberType, PreRegistrationField } from "@/domain/entities";
import { COLLECTIONS } from "@/infrastructure/firebase/collections";
import { requireAdminPermission } from "@/infrastructure/auth/requireAdminPermission";
import {
  addDocument,
  deleteDocument,
  updateDocument,
} from "@/infrastructure/repositories/server/adminWrites";
import {
  recruitmentServerRepository,
  type OTScheduleInput,
  type PreRegistrationFilters,
  type PreRegistrationRecord,
  type RecruitmentDetailInput,
} from "@/infrastructure/repositories/server/recruitmentServerRepository";

const GROUP = "members";

// ==================== 멤버 ====================

/** 멤버 추가 입력 */
interface MemberCreatePayload {
  memberName: string;
  generation: number;
  memberType: MemberType;
  isActive: boolean;
  profileImageUrl?: string;
  bio?: string;
  field?: string;
}

/** 멤버 추가 (선택 필드는 빈 문자열로 저장) */
export async function createMemberAction(data: MemberCreatePayload): Promise<string> {
  await requireAdminPermission(GROUP);
  return addDocument(COLLECTIONS.MEMBERS, {
    memberName: data.memberName,
    generation: data.generation,
    memberType: data.memberType,
    isActive: data.isActive,
    profileImageUrl: data.profileImageUrl ?? "",
    bio: data.bio ?? "",
    field: data.field ?? "",
  });
}

/** 멤버 수정 */
export async function updateMemberAction(
  id: string,
  data: Partial<MemberCreatePayload>
): Promise<void> {
  await requireAdminPermission(GROUP);
  await updateDocument(COLLECTIONS.MEMBERS, id, data);
}

/** 멤버 삭제 */
export async function deleteMemberAction(id: string): Promise<void> {
  await requireAdminPermission(GROUP);
  await deleteDocument(COLLECTIONS.MEMBERS, id);
}

// ==================== 모집 설정 ====================

/** 새 기수 모집 열기 */
export async function openRecruitmentAction(
  generation: number,
  formLink: string,
  formLinkOther: string
): Promise<void> {
  await requireAdminPermission(GROUP);
  await recruitmentServerRepository.openRecruitment(generation, formLink, formLinkOther);
}

/** 모집 중인 기수의 지원서 링크 수정 */
export async function updateRecruitmentFormLinksAction(
  formLink: string,
  formLinkOther: string
): Promise<void> {
  await requireAdminPermission(GROUP);
  await recruitmentServerRepository.updateFormLinks(formLink, formLinkOther);
}

/** 모집 마감 */
export async function closeRecruitmentAction(): Promise<void> {
  await requireAdminPermission(GROUP);
  await recruitmentServerRepository.closeRecruitment();
}

// ==================== 모집 상세·OT ====================

/** 모집 상세 정보 저장 */
export async function saveRecruitmentDetailAction(
  generation: number,
  data: RecruitmentDetailInput
): Promise<void> {
  await requireAdminPermission(GROUP);
  await recruitmentServerRepository.saveDetail(generation, data);
}

/** OT 일정 추가 */
export async function addOTScheduleAction(
  generation: number,
  data: OTScheduleInput
): Promise<string> {
  await requireAdminPermission(GROUP);
  return recruitmentServerRepository.addOTSchedule(generation, data);
}

/** OT 일정 수정 */
export async function updateOTScheduleAction(
  generation: number,
  otId: string,
  data: Partial<OTScheduleInput>
): Promise<void> {
  await requireAdminPermission(GROUP);
  await recruitmentServerRepository.updateOTSchedule(generation, otId, data);
}

/** OT 일정 삭제 */
export async function deleteOTScheduleAction(generation: number, otId: string): Promise<void> {
  await requireAdminPermission(GROUP);
  await recruitmentServerRepository.deleteOTSchedule(generation, otId);
}

// ==================== 사전등록 신청 (개인정보) ====================

/** 사전등록 신청자 목록 조회 */
export async function listPreRegistrationsAction(
  filters?: PreRegistrationFilters
): Promise<PreRegistrationRecord[]> {
  await requireAdminPermission(GROUP);
  return recruitmentServerRepository.listPreRegistrations(filters);
}

/** 사전등록 신청이 있는 기수 목록 조회 */
export async function listPreRegistrationGenerationsAction(): Promise<number[]> {
  await requireAdminPermission(GROUP);
  return recruitmentServerRepository.listGenerations();
}

/** 사전등록 신청 삭제 */
export async function deletePreRegistrationAction(id: string): Promise<void> {
  await requireAdminPermission(GROUP);
  await recruitmentServerRepository.deletePreRegistration(id);
}

// ==================== 사전등록 폼 필드 ====================

/** 폼 필드 추가 */
export async function addPreRegistrationFormFieldAction(
  data: Omit<PreRegistrationField, "id">
): Promise<string> {
  await requireAdminPermission(GROUP);
  return recruitmentServerRepository.addFormField(data);
}

/** 폼 필드 수정 */
export async function updatePreRegistrationFormFieldAction(
  id: string,
  data: Partial<Omit<PreRegistrationField, "id">>
): Promise<void> {
  await requireAdminPermission(GROUP);
  await recruitmentServerRepository.updateFormField(id, data);
}

/** 폼 필드 삭제 */
export async function deletePreRegistrationFormFieldAction(id: string): Promise<void> {
  await requireAdminPermission(GROUP);
  await recruitmentServerRepository.deleteFormField(id);
}

/** 폼 필드 순서 일괄 변경 */
export async function updatePreRegistrationFormFieldsOrderAction(
  orders: { id: string; order: number }[]
): Promise<void> {
  await requireAdminPermission(GROUP);
  await recruitmentServerRepository.updateFormFieldsOrder(orders);
}
