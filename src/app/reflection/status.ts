import "server-only";

import { auth } from "@/auth";
import { hasAdminPermission } from "@/domain/auth/permissions";
import { DEFAULT_RETRO_VIEW_UNTIL, isRetroViewOpen } from "@/domain/retro/admin";
import { retroServerRepository } from "@/infrastructure/repositories/server/retroServerRepository";
import { DEMO_DEADLINE, isRetroDemo } from "./demo";

/** 공개 화면(트리·작성)에 보여 줄 제출 상태 (제출 코드는 넣지 않음) */
export interface RetroPublicStatus {
  /** 제출 마감 시각 (ISO), 없으면 null */
  deadline: string | null;
  /** 운영진이 제출을 받고 있는지 */
  accepting: boolean;
  /** 트리·회고 보기를 열어 두는 마지막 시각 (ISO), 없으면 기한 없음 */
  viewUntil: string | null;
}

/**
 * 제출 마감 시각과 제출 스위치를 읽습니다. 읽지 못하면 마감 표시 없이 "받는 중"으로 둡니다.
 * (실제 제출 가능 여부는 POST /api/reflection가 다시 확인합니다)
 *
 * @returns {Promise<RetroPublicStatus>} 공개 제출 상태
 */
export async function loadRetroPublicStatus(): Promise<RetroPublicStatus> {
  if (isRetroDemo()) return { deadline: DEMO_DEADLINE, accepting: true, viewUntil: process.env.RETRO_DEMO_VIEW_UNTIL ?? null };
  try {
    const settings = await retroServerRepository.getSettings();
    return {
      deadline: settings?.deadline ?? null,
      accepting: settings?.accepting ?? true,
      viewUntil: settings ? settings.viewUntil : DEFAULT_RETRO_VIEW_UNTIL,
    };
  } catch (error) {
    console.error("Failed to load retro status:", error);
    return { deadline: null, accepting: true, viewUntil: null };
  }
}

/**
 * 지금 회고를 볼 수 있는지 확인합니다. 다시 보기 기한이 지나도 운영진(운영 그룹)은 볼 수 있습니다.
 *
 * @param {RetroPublicStatus} status - 공개 제출 상태
 * @returns {Promise<boolean>} 볼 수 있으면 true
 */
export async function canViewRetros(status: RetroPublicStatus): Promise<boolean> {
  if (isRetroViewOpen(status.viewUntil, Date.now())) return true;
  try {
    const session = await auth();
    return hasAdminPermission(session?.user?.role, "operations");
  } catch (error) {
    console.error("Failed to check retro admin session:", error);
    return false;
  }
}
