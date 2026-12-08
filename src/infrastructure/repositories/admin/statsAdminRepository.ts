import type { Stats } from "@/domain/entities";
import { toActionPayload } from "@/infrastructure/firebase/actionPayload";
import { updateStatsAction } from "@/app/admin/_actions/siteSettings";

/**
 * 통계 관리자 Repository
 *
 * 조회는 기존 statsRepository를 사용하고, 쓰기는 Server Action(서버 권한 검증)으로 처리합니다.
 */
export class StatsAdminRepository {
  /**
   * 통계 업데이트 (병합 저장)
   */
  async updateStats(data: Omit<Stats, "updatedAt">): Promise<void> {
    await updateStatsAction(toActionPayload(data) as Record<string, unknown>);
  }
}

export const statsAdminRepository = new StatsAdminRepository();
