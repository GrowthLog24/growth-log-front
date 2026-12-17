import "server-only";

import { retroServerRepository } from "@/infrastructure/repositories/server/retroServerRepository";
import { DEMO_DEADLINE, isRetroDemo } from "./demo";

/** 공개 화면(트리·작성)에 보여 줄 제출 상태 (제출 코드는 넣지 않음) */
export interface RetroPublicStatus {
  /** 제출 마감 시각 (ISO), 없으면 null */
  deadline: string | null;
  /** 운영진이 제출을 받고 있는지 */
  accepting: boolean;
}

/**
 * 제출 마감 시각과 제출 스위치를 읽습니다. 읽지 못하면 마감 표시 없이 "받는 중"으로 둡니다.
 * (실제 제출 가능 여부는 POST /api/reflection가 다시 확인합니다)
 *
 * @returns {Promise<RetroPublicStatus>} 공개 제출 상태
 */
export async function loadRetroPublicStatus(): Promise<RetroPublicStatus> {
  if (isRetroDemo()) return { deadline: DEMO_DEADLINE, accepting: true };
  try {
    const settings = await retroServerRepository.getSettings();
    return { deadline: settings?.deadline ?? null, accepting: settings?.accepting ?? true };
  } catch (error) {
    console.error("Failed to load retro status:", error);
    return { deadline: null, accepting: true };
  }
}
