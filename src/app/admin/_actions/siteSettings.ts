"use server";

/**
 * 사이트 설정 그룹 Server Action (권한 그룹: siteSettings)
 *
 * 사이트 정보(siteConfig/main)와 통계(stats/main)의 저장을 서버(Firebase Admin SDK)에서 처리합니다.
 * CTA 버튼 설정도 siteConfig 에 저장됩니다.
 *
 * ⚠️ 이 파일의 모든 export 함수는 외부에서 직접 호출할 수 있는 엔드포인트입니다.
 *    반드시 첫 줄에서 `requireAdminPermission("siteSettings")`를 호출해야 합니다.
 */

import { COLLECTIONS, DOCUMENT_IDS } from "@/infrastructure/firebase/collections";
import { requireAdminPermission } from "@/infrastructure/auth/requireAdminPermission";
import { mergeDocument } from "@/infrastructure/repositories/server/adminWrites";

const GROUP = "siteSettings";

/** 사이트 정보 병합 저장 */
export async function updateSiteConfigAction(data: Record<string, unknown>): Promise<void> {
  await requireAdminPermission(GROUP);
  await mergeDocument(COLLECTIONS.SITE_CONFIG, DOCUMENT_IDS.SITE_CONFIG_MAIN, data);
}

/** 통계 병합 저장 */
export async function updateStatsAction(data: Record<string, unknown>): Promise<void> {
  await requireAdminPermission(GROUP);
  await mergeDocument(COLLECTIONS.STATS, DOCUMENT_IDS.STATS_MAIN, data);
}
