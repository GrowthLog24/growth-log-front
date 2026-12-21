import type { SiteConfig } from "@/domain/entities";
import { toActionPayload } from "@/infrastructure/firebase/actionPayload";
import {
  updateHomePopupAction,
  updateSiteConfigAction,
  type UpdateHomePopupResult,
} from "@/app/admin/_actions/siteSettings";
import type { HomePopupInput } from "@/domain/popup/rules";

/**
 * 사이트 정보 설정 관리자 Repository
 *
 * 조회는 기존 siteConfigRepository를 사용하고, 쓰기는 Server Action(서버 권한 검증)으로 처리합니다.
 */
export class SiteConfigAdminRepository {
  /**
   * 사이트 정보 설정 업데이트 (병합 저장)
   */
  async updateSiteConfig(data: Omit<SiteConfig, "updatedAt">): Promise<void> {
    await updateSiteConfigAction(toActionPayload(data) as Record<string, unknown>);
  }

  /**
   * 홈 팝업 저장 (검증 실패 시 { ok: false, error } 반환)
   */
  async updateHomePopup(data: HomePopupInput): Promise<UpdateHomePopupResult> {
    return updateHomePopupAction(data);
  }
}

export const siteConfigAdminRepository = new SiteConfigAdminRepository();
