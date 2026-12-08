import type { SiteConfig } from "@/domain/entities";
import { toActionPayload } from "@/infrastructure/firebase/actionPayload";
import { updateSiteConfigAction } from "@/app/admin/_actions/siteSettings";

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
}

export const siteConfigAdminRepository = new SiteConfigAdminRepository();
