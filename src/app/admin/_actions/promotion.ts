"use server";

/**
 * 홍보 그룹 Server Action (권한 그룹: promotion)
 *
 * 홍보물 QR 링크의 생성·수정·삭제를 서버(Firebase Admin SDK)에서 처리합니다.
 * 공개 리디렉트와 스캔 기록은 `/apply/[keyword]`(promotionLinkServerRepository)가 담당합니다.
 *
 * ⚠️ 이 파일의 모든 export 함수는 외부에서 직접 호출할 수 있는 엔드포인트입니다.
 *    반드시 첫 줄에서 `requireAdminPermission("promotion")`를 호출해야 합니다.
 */

import { COLLECTIONS } from "@/infrastructure/firebase/collections";
import { requireAdminPermission } from "@/infrastructure/auth/requireAdminPermission";
import {
  addDocument,
  assertPlainObject,
  deleteDocument,
  updateDocument,
} from "@/infrastructure/repositories/server/adminWrites";

const GROUP = "promotion";

/** 링크 생성 입력값 (PromotionLinkInput 과 같은 모양) */
interface PromotionLinkPayload {
  name: string;
  keyword: string;
  note: string;
  targetUrl: string;
  isActive: boolean;
}

/** QR 링크 생성 (스캔 수 0으로 시작) */
export async function createPromotionLinkAction(data: PromotionLinkPayload): Promise<string> {
  await requireAdminPermission(GROUP);
  return addDocument(COLLECTIONS.PROMOTION_LINKS, { ...assertPlainObject(data), scanCount: 0 });
}

/** QR 링크 수정 */
export async function updatePromotionLinkAction(
  id: string,
  data: Partial<PromotionLinkPayload>
): Promise<void> {
  await requireAdminPermission(GROUP);
  await updateDocument(COLLECTIONS.PROMOTION_LINKS, id, data);
}

/** QR 링크 삭제 */
export async function deletePromotionLinkAction(id: string): Promise<void> {
  await requireAdminPermission(GROUP);
  await deleteDocument(COLLECTIONS.PROMOTION_LINKS, id);
}
