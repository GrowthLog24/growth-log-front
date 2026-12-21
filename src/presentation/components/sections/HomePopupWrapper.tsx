import { siteConfigRepository } from "@/infrastructure/repositories/siteConfigRepository";
import { canShowHomePopup } from "@/domain/popup/rules";
import { HomePopup } from "./HomePopup";

/**
 * 홈 팝업 서버 래퍼 컴포넌트
 * 어드민에서 켠 팝업 설정을 읽어, 켜져 있을 때만 팝업을 그립니다.
 */
export async function HomePopupWrapper() {
  const popup = await siteConfigRepository.getHomePopup();

  if (!canShowHomePopup(popup)) {
    return null;
  }

  return <HomePopup popup={popup} />;
}
