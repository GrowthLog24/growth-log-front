"use server";

/**
 * 콘텐츠 그룹 Server Action (권한 그룹: content)
 *
 * 커뮤니티 블로그, 활동 기록, 수상 내역, 멤버 후기, 공지사항, FAQ, 월별 일정의 쓰기를
 * 서버(Firebase Admin SDK)에서 처리합니다.
 *
 * ⚠️ 이 파일의 모든 export 함수는 외부에서 직접 호출할 수 있는 엔드포인트입니다.
 *    반드시 첫 줄에서 `requireAdminPermission("content")`를 호출해야 합니다.
 *
 * 화면은 기존 `*AdminRepository`를 그대로 사용하고, 리포지토리의 쓰기 메서드가
 * 이 액션을 호출합니다. Timestamp는 `toActionPayload`로 Date로 바꿔서 넘어오며,
 * Admin SDK가 Date를 Timestamp로 저장합니다.
 */

import type { ActivityCategory, MonthlySchedule } from "@/domain/entities";
import { COLLECTIONS } from "@/infrastructure/firebase/collections";
import { requireAdminPermission } from "@/infrastructure/auth/requireAdminPermission";
import {
  addDocument,
  assertDocumentId,
  assertPlainObject,
  batchSetDocuments,
  batchUpdateDocuments,
  deleteDocument,
  getMaxNumber,
  setDocument,
  updateDocument,
} from "@/infrastructure/repositories/server/adminWrites";

type Data = Record<string, unknown>;

const GROUP = "content";

const ACTIVITY_CATEGORIES: readonly ActivityCategory[] = [
  "project",
  "study",
  "growth-log",
  "lecture",
  "growth-talk",
  "club",
];

// ==================== 공지사항 ====================

/** 공지사항 생성 */
export async function createNoticeAction(data: Data): Promise<string> {
  await requireAdminPermission(GROUP);
  return addDocument(COLLECTIONS.NOTICES, data);
}

/** 공지사항 수정 */
export async function updateNoticeAction(id: string, data: Data): Promise<void> {
  await requireAdminPermission(GROUP);
  await updateDocument(COLLECTIONS.NOTICES, id, data);
}

/** 공지사항 삭제 */
export async function deleteNoticeAction(id: string): Promise<void> {
  await requireAdminPermission(GROUP);
  await deleteDocument(COLLECTIONS.NOTICES, id);
}

/** 공지사항 순서 일괄 변경 */
export async function updateNoticesOrderAction(
  orders: { id: string; sortOrder: number }[]
): Promise<void> {
  await requireAdminPermission(GROUP);
  const updates: { id: string; data: Data }[] = [];
  for (const { id, sortOrder } of orders) {
    updates.push({ id, data: { sortOrder } });
  }
  await batchUpdateDocuments(COLLECTIONS.NOTICES, updates);
}

// ==================== FAQ ====================

/** FAQ 생성 (createdAt 없이 updatedAt만 기록) */
export async function createFAQAction(data: Data): Promise<string> {
  await requireAdminPermission(GROUP);
  return addDocument(COLLECTIONS.FAQS, data, { updatedAt: true });
}

/** FAQ 생성 — 카테고리 안에서 다음 순서를 자동 지정 (첫 항목은 0) */
export async function createFAQWithAutoOrderAction(data: Data): Promise<string> {
  await requireAdminPermission(GROUP);
  const input = assertPlainObject(data);
  const max = await getMaxNumber(COLLECTIONS.FAQS, "order", {
    field: "category",
    value: input.category,
  });
  return addDocument(
    COLLECTIONS.FAQS,
    { ...input, order: max === null ? 0 : max + 1 },
    { updatedAt: true }
  );
}

/** FAQ 수정 */
export async function updateFAQAction(id: string, data: Data): Promise<void> {
  await requireAdminPermission(GROUP);
  await updateDocument(COLLECTIONS.FAQS, id, data);
}

/** FAQ 삭제 */
export async function deleteFAQAction(id: string): Promise<void> {
  await requireAdminPermission(GROUP);
  await deleteDocument(COLLECTIONS.FAQS, id);
}

/** FAQ 순서 일괄 변경 */
export async function updateFAQsOrderAction(
  orders: { id: string; order: number }[]
): Promise<void> {
  await requireAdminPermission(GROUP);
  const updates: { id: string; data: Data }[] = [];
  for (const { id, order } of orders) {
    updates.push({ id, data: { order } });
  }
  await batchUpdateDocuments(COLLECTIONS.FAQS, updates);
}

// ==================== FAQ 카테고리 ====================

/** FAQ 카테고리 추가 (createdAt만 기록) */
export async function addFAQCategoryAction(name: string, order: number): Promise<string> {
  await requireAdminPermission(GROUP);
  return addDocument(COLLECTIONS.FAQ_CATEGORIES, { name, order }, { createdAt: true });
}

/** FAQ 카테고리 이름 수정 (시각 필드 갱신 없음) */
export async function updateFAQCategoryAction(id: string, name: string): Promise<void> {
  await requireAdminPermission(GROUP);
  await updateDocument(COLLECTIONS.FAQ_CATEGORIES, id, { name }, false);
}

/** FAQ 카테고리 순서 변경 (시각 필드 갱신 없음) */
export async function updateFAQCategoryOrderAction(id: string, order: number): Promise<void> {
  await requireAdminPermission(GROUP);
  await updateDocument(COLLECTIONS.FAQ_CATEGORIES, id, { order }, false);
}

/** FAQ 카테고리 삭제 */
export async function deleteFAQCategoryAction(id: string): Promise<void> {
  await requireAdminPermission(GROUP);
  await deleteDocument(COLLECTIONS.FAQ_CATEGORIES, id);
}

// ==================== 커뮤니티 블로그 ====================

/** 커뮤니티 블로그 추가 */
export async function addCommunityBlogAction(data: Data): Promise<string> {
  await requireAdminPermission(GROUP);
  const input = assertPlainObject(data);
  return addDocument(COLLECTIONS.COMMUNITY_BLOGS, {
    title: input.title,
    url: input.url,
    platform: input.platform,
    thumbnailUrl: input.thumbnailUrl,
    generation: input.generation,
    publishedAt: input.publishedAt,
    order: 0,
    isActive: true,
  });
}

/** 커뮤니티 블로그 수정 */
export async function updateCommunityBlogAction(id: string, data: Data): Promise<void> {
  await requireAdminPermission(GROUP);
  await updateDocument(COLLECTIONS.COMMUNITY_BLOGS, id, data);
}

/** 커뮤니티 블로그 삭제 */
export async function deleteCommunityBlogAction(id: string): Promise<void> {
  await requireAdminPermission(GROUP);
  await deleteDocument(COLLECTIONS.COMMUNITY_BLOGS, id);
}

// ==================== 활동 기록 ====================

/** 활동 추가 (카테고리는 서버에서 허용 목록으로 검증) */
export async function addActivityAction(category: ActivityCategory, data: Data): Promise<string> {
  await requireAdminPermission(GROUP);
  if (!ACTIVITY_CATEGORIES.includes(category)) {
    throw new Error("활동 카테고리가 올바르지 않습니다.");
  }
  return addDocument(COLLECTIONS.ACTIVITIES, { ...assertPlainObject(data), category });
}

/** 활동 수정 */
export async function updateActivityAction(id: string, data: Data): Promise<void> {
  await requireAdminPermission(GROUP);
  await updateDocument(COLLECTIONS.ACTIVITIES, id, data);
}

/** 활동 삭제 */
export async function deleteActivityAction(id: string): Promise<void> {
  await requireAdminPermission(GROUP);
  await deleteDocument(COLLECTIONS.ACTIVITIES, id);
}

// ==================== 수상 내역 ====================

/** 수상 내역 추가 */
export async function addAwardAction(data: Data): Promise<string> {
  await requireAdminPermission(GROUP);
  return addDocument(COLLECTIONS.AWARDS, data);
}

/** 수상 내역 수정 */
export async function updateAwardAction(id: string, data: Data): Promise<void> {
  await requireAdminPermission(GROUP);
  await updateDocument(COLLECTIONS.AWARDS, id, data);
}

/** 수상 내역 삭제 */
export async function deleteAwardAction(id: string): Promise<void> {
  await requireAdminPermission(GROUP);
  await deleteDocument(COLLECTIONS.AWARDS, id);
}

// ==================== 멤버 후기 ====================

/** 멤버 후기 생성 */
export async function createTestimonialAction(data: Data): Promise<string> {
  await requireAdminPermission(GROUP);
  return addDocument(COLLECTIONS.TESTIMONIALS, data);
}

/** 멤버 후기 생성 — 다음 순서를 자동 지정 (첫 항목은 1) */
export async function createTestimonialWithAutoOrderAction(data: Data): Promise<string> {
  await requireAdminPermission(GROUP);
  const max = await getMaxNumber(COLLECTIONS.TESTIMONIALS, "order");
  return addDocument(COLLECTIONS.TESTIMONIALS, {
    ...assertPlainObject(data),
    order: max === null ? 1 : max + 1,
  });
}

/** 멤버 후기 수정 */
export async function updateTestimonialAction(id: string, data: Data): Promise<void> {
  await requireAdminPermission(GROUP);
  await updateDocument(COLLECTIONS.TESTIMONIALS, id, data);
}

/** 멤버 후기 삭제 */
export async function deleteTestimonialAction(id: string): Promise<void> {
  await requireAdminPermission(GROUP);
  await deleteDocument(COLLECTIONS.TESTIMONIALS, id);
}

// ==================== 월별 일정 ====================

function toScheduleDoc(schedule: MonthlySchedule): { id: string; data: Data } {
  const input = assertPlainObject(schedule) as unknown as MonthlySchedule;
  const id = assertDocumentId(String(input.phase));
  return {
    id,
    data: { phase: input.phase, months: input.months, activities: input.activities },
  };
}

/** 월별 일정 단건 저장 (phase를 문서 ID로 덮어쓰기) */
export async function saveMonthlyScheduleAction(schedule: MonthlySchedule): Promise<void> {
  await requireAdminPermission(GROUP);
  const { id, data } = toScheduleDoc(schedule);
  await setDocument(COLLECTIONS.MONTHLY_SCHEDULES, id, data);
}

/** 월별 일정 전체 저장 */
export async function saveMonthlySchedulesAction(schedules: MonthlySchedule[]): Promise<void> {
  await requireAdminPermission(GROUP);
  const docs: { id: string; data: Data }[] = [];
  for (const schedule of schedules) {
    docs.push(toScheduleDoc(schedule));
  }
  await batchSetDocuments(COLLECTIONS.MONTHLY_SCHEDULES, docs);
}
