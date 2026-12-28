import "server-only";

import { isValidDownloadToken } from "@/domain/retro/rules";
import {
  retroServerRepository,
  type OwnedRetro,
} from "@/infrastructure/repositories/server/retroServerRepository";
import { isRetroDemo } from "../demo";

/**
 * 개인 다운로드 링크 토큰으로 회고를 찾습니다. 모양이 틀린 토큰은 DB를 읽지 않고 null입니다.
 * 데모 모드에서는 모양만 맞으면 데모 회고를 돌려줍니다.
 *
 * @param {string} token - 주소의 토큰
 * @returns {Promise<OwnedRetro | null>} 회고, 없으면 null
 */
export async function findOwnedRetro(token: string): Promise<OwnedRetro | null> {
  if (!isValidDownloadToken(token)) return null;
  if (isRetroDemo()) return { id: "demo1", name: "김그로", keywords: ["버티기", "첫 배포", "러닝"] };
  return retroServerRepository.findByDownloadToken(token);
}
