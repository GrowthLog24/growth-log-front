import "server-only";

import { FieldValue } from "firebase-admin/firestore";
import { getAdminDb } from "@/infrastructure/firebase/admin";
import { COLLECTIONS } from "@/infrastructure/firebase/collections";
import type { PromotionLink } from "@/domain/entities";

/**
 * 홍보물 QR 링크 Repository — 서버 전용 (Firebase Admin SDK)
 *
 * 공개 리디렉트 페이지(`/apply/[keyword]`)에서 사용합니다.
 * 링크 관리(생성·수정·삭제)는 admin 화면의 `promotionLinkAdminRepository`가 담당합니다.
 */
export class PromotionLinkServerRepository {
  private get db() {
    return getAdminDb();
  }

  /**
   * 키워드로 링크를 조회합니다.
   *
   * @param {string} keyword - 정규화된 키워드
   * @returns {Promise<PromotionLink | null>} 링크 (없으면 null)
   */
  async getByKeyword(keyword: string): Promise<PromotionLink | null> {
    const snapshot = await this.db
      .collection(COLLECTIONS.PROMOTION_LINKS)
      .where("keyword", "==", keyword)
      .limit(1)
      .get();
    const found = snapshot.docs[0];
    if (!found) return null;
    return { id: found.id, ...found.data() } as PromotionLink;
  }

  /**
   * 스캔 1회를 기록합니다.
   *
   * 링크 문서의 누적 수치(빠른 조회용)와 스캔 이벤트 문서(기간별 추이 집계용)를
   * 함께 남깁니다. 통계 기록이 실패해도 리디렉트는 성공해야 하므로,
   * 호출하는 쪽에서 에러를 삼키고 진행합니다.
   *
   * @param {Pick<PromotionLink, "id" | "keyword">} link - 스캔된 링크
   */
  async recordScan(link: Pick<PromotionLink, "id" | "keyword">): Promise<void> {
    await Promise.all([
      this.db.collection(COLLECTIONS.PROMOTION_LINKS).doc(link.id).update({
        scanCount: FieldValue.increment(1),
        lastScannedAt: FieldValue.serverTimestamp(),
      }),
      this.db.collection(COLLECTIONS.PROMOTION_LINK_SCANS).add({
        linkId: link.id,
        keyword: link.keyword,
        scannedAt: FieldValue.serverTimestamp(),
      }),
    ]);
  }
}

export const promotionLinkServerRepository = new PromotionLinkServerRepository();
