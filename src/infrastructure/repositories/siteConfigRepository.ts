import { doc, getDoc } from "firebase/firestore";
import { db, COLLECTIONS, DOCUMENT_IDS } from "@/infrastructure/firebase";
import type { ISiteConfigRepository, IStatsRepository } from "@/domain/repositories";
import type { SiteConfig, Stats } from "@/domain/entities";
import { parseHomePopupInput, type HomePopupInput } from "@/domain/popup/rules";

/**
 * 사이트 정보 설정 Repository Firestore 구현체
 */
export class SiteConfigRepository implements ISiteConfigRepository {
  async getSiteConfig(): Promise<SiteConfig | null> {
    try {
      const docRef = doc(db, COLLECTIONS.SITE_CONFIG, DOCUMENT_IDS.SITE_CONFIG_MAIN);
      const snapshot = await getDoc(docRef);

      if (!snapshot.exists()) {
        return null;
      }

      return snapshot.data() as SiteConfig;
    } catch (error) {
      console.error("Failed to fetch site config:", error);
      return null;
    }
  }

  /**
   * 홈 팝업 설정 조회 (siteConfig/homePopup)
   *
   * 저장된 값이 형식에 맞지 않으면 null을 돌려줘 팝업을 띄우지 않습니다.
   */
  async getHomePopup(): Promise<HomePopupInput | null> {
    try {
      const docRef = doc(db, COLLECTIONS.SITE_CONFIG, DOCUMENT_IDS.SITE_CONFIG_HOME_POPUP);
      const snapshot = await getDoc(docRef);

      if (!snapshot.exists()) {
        return null;
      }

      const parsed = parseHomePopupInput(snapshot.data());
      return parsed.ok ? parsed.value : null;
    } catch (error) {
      console.error("Failed to fetch home popup:", error);
      return null;
    }
  }
}

/**
 * 통계 Repository Firestore 구현체
 */
export class StatsRepository implements IStatsRepository {
  async getStats(): Promise<Stats | null> {
    try {
      const docRef = doc(db, COLLECTIONS.STATS, DOCUMENT_IDS.STATS_MAIN);
      const snapshot = await getDoc(docRef);

      if (!snapshot.exists()) {
        return null;
      }

      return snapshot.data() as Stats;
    } catch (error) {
      console.error("Failed to fetch stats:", error);
      return null;
    }
  }
}

export const siteConfigRepository = new SiteConfigRepository();
export const statsRepository = new StatsRepository();
