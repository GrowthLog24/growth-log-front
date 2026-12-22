"use server";

/**
 * 홍보 그룹 Server Action (권한 그룹: promotion)
 *
 * - 홍보물 QR 링크의 생성·수정·삭제
 * - 방송대 홍보 게시판·홍보 묶음·차수별 게시 기록의 조회·저장·삭제 (knouBoards / knouCampaigns / knouPostings)
 *
 * 모두 서버(Firebase Admin SDK)에서 처리합니다.
 * 공개 리디렉트와 스캔 기록은 `/apply/[keyword]`(promotionLinkServerRepository)가 담당합니다.
 *
 * ⚠️ 이 파일의 모든 export 함수는 외부에서 직접 호출할 수 있는 엔드포인트입니다.
 *    반드시 첫 줄에서 `requireAdminPermission("promotion")`를 호출해야 합니다.
 */

import { COLLECTIONS } from "@/infrastructure/firebase/collections";
import { requireAdminPermission } from "@/infrastructure/auth/requireAdminPermission";
import { knouPromotionServerRepository } from "@/infrastructure/repositories/server";
import {
  parseBoardInput,
  parseCampaignInput,
  parseListedPosts,
  parsePostingInput,
  type KnouBoardView,
} from "@/domain/knouPromotion/records";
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

// ==================== 방송대 홍보 게시판 ====================

/**
 * 홍보 묶음 목록 + 고른 묶음의 게시판 스냅샷 조회
 *
 * @param {string | null} campaignId - 볼 홍보 묶음 (null이면 최신 기수 묶음)
 */
export async function getKnouBoardViewAction(campaignId: string | null): Promise<KnouBoardView> {
  await requireAdminPermission(GROUP);
  if (campaignId !== null && typeof campaignId !== "string") throw new Error("홍보 묶음 ID가 올바르지 않습니다.");
  return knouPromotionServerRepository.getView(campaignId);
}

/**
 * 홍보 묶음 만들기 (같은 기수·종류가 이미 있으면 그 묶음을 돌려줌)
 *
 * @returns {Promise<string>} 홍보 묶음 ID
 */
export async function createKnouCampaignAction(data: unknown): Promise<string> {
  await requireAdminPermission(GROUP);
  return knouPromotionServerRepository.ensureCampaign(parseCampaignInput(data));
}

/**
 * 게시판 저장 (id가 null이면 새로 만듦)
 *
 * @returns {Promise<string>} 저장된 게시판 ID
 */
export async function saveKnouBoardAction(id: string | null, data: unknown): Promise<string> {
  await requireAdminPermission(GROUP);
  return knouPromotionServerRepository.saveBoard(id, parseBoardInput(data));
}

/**
 * 게시판 목록 1페이지 확인 결과 저장 (방송대 게시 도우미가 확인한 값)
 *
 * @param {string} boardId - 게시판 ID
 * @param {boolean} found - 1페이지에 그로스로그 글이 있었는지
 * @param {string} checkedDate - 확인일 (YYYY-MM-DD)
 */
export async function saveKnouFirstPageCheckAction(boardId: string, found: boolean, checkedDate: string): Promise<void> {
  await requireAdminPermission(GROUP);
  if (typeof found !== "boolean") throw new Error("확인 결과가 올바르지 않습니다.");
  if (typeof checkedDate !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(checkedDate)) throw new Error("확인일이 올바르지 않습니다.");
  await knouPromotionServerRepository.saveFirstPageCheck(boardId, found ? "O" : "X", checkedDate);
}

/**
 * 방송대 목록에서 읽은 글로 기존 게시 기록의 조회수와 잘못된 링크를 맞춤
 *
 * @param {string} boardId - 게시판 ID
 * @param {unknown} posts - 그 게시판의 그로스로그 글 (번호·주소·작성일·조회수)
 */
export async function syncKnouPostingsAction(boardId: string, posts: unknown): Promise<void> {
  await requireAdminPermission(GROUP);
  await knouPromotionServerRepository.syncPostings(boardId, parseListedPosts(posts));
}

/** 게시판 삭제 (해당 게시판의 게시 기록도 함께 삭제) */
export async function deleteKnouBoardAction(id: string): Promise<void> {
  await requireAdminPermission(GROUP);
  await knouPromotionServerRepository.deleteBoard(id);
}

/** 차수 게시 기록 저장 (같은 게시판·홍보 묶음·차수면 덮어씀) */
export async function saveKnouPostingAction(data: unknown): Promise<void> {
  const email = await requireAdminPermission(GROUP);
  await knouPromotionServerRepository.savePosting(parsePostingInput(data), email);
}

/** 차수 게시 기록 삭제 */
export async function deleteKnouPostingAction(boardId: string, campaignId: string, round: number): Promise<void> {
  await requireAdminPermission(GROUP);
  if (!Number.isInteger(round) || round < 1) throw new Error("게시 차수가 올바르지 않습니다.");
  await knouPromotionServerRepository.deletePosting(boardId, campaignId, round);
}
