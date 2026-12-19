"use server";

/**
 * 송년회 밸런스게임 운영 Server Action (권한 그룹: operations)
 *
 * 진행(이전·다음·전체 초기화), 투표 받기 스위치, 질문 편집, 진행자 코드를 서버(Firebase Admin SDK)에서 처리합니다.
 *
 * ⚠️ 이 파일의 모든 export 함수는 외부에서 직접 호출할 수 있는 엔드포인트입니다.
 *    반드시 첫 줄에서 `requireAdminPermission("operations")`를 호출해야 합니다.
 */

import { requireAdminPermission } from "@/infrastructure/auth/requireAdminPermission";
import {
  balanceServerRepository,
  type BalanceAdminSnapshot,
  type BalanceSaveQuestionsResult,
} from "@/infrastructure/repositories/server/balanceServerRepository";
import { isHostAction, parseBalanceQuestions, type BalanceHostAction } from "@/domain/balance/rules";
import { parseStageSecs } from "@/domain/balance/stages";

const GROUP = "operations";

/** 진행자 코드 최대 길이 */
const HOST_CODE_MAX_LENGTH = 40;

/** /admin/balance 화면 데이터 */
export interface BalanceAdminData extends BalanceAdminSnapshot {
  /** 환경변수 BALANCE_HOST_CODE가 있는지 (어드민 코드가 비었을 때 이 값을 씀) */
  envHostCodeConfigured: boolean;
  /** 응답을 만든 서버 시각 (epoch ms). 남은 시간 계산용 */
  serverNow: number;
}

/** 밸런스게임 어드민 데이터 조회 (진행자 코드가 있어 공개 화면에서 읽지 않음) */
export async function getBalanceAdminDataAction(): Promise<BalanceAdminData> {
  await requireAdminPermission(GROUP);
  const snapshot = await balanceServerRepository.getAdminSnapshot();
  return { ...snapshot, envHostCodeConfigured: Boolean(process.env.BALANCE_HOST_CODE?.trim()), serverNow: Date.now() };
}

/** 이전·다음 질문, 전체 초기화, 토론 단계 시작·연장·종료 (진행자 코드 없이 어드민 권한으로) */
export async function controlBalanceAction(action: BalanceHostAction): Promise<void> {
  await requireAdminPermission(GROUP);
  if (!isHostAction(action)) throw new Error("없는 동작입니다.");
  await balanceServerRepository.control(action);
}

/** 투표 받기 켜기/끄기 */
export async function setBalanceAcceptingAction(accepting: boolean): Promise<void> {
  await requireAdminPermission(GROUP);
  await balanceServerRepository.setAccepting(accepting === true);
}

/**
 * 질문 저장. 순서·개수가 바뀌었는데 resetRound가 false면 저장하지 않고 "needsReset"을 돌려줍니다.
 * 잘못된 입력이면 저장하지 않고 사용자에게 보여줄 메시지를 { error }로 돌려줍니다.
 */
export async function saveBalanceQuestionsAction(
  questions: unknown,
  resetRound: boolean
): Promise<{ result: BalanceSaveQuestionsResult } | { error: string }> {
  await requireAdminPermission(GROUP);
  const parsed = parseBalanceQuestions(questions);
  if (!parsed.ok) return { error: parsed.error };
  return { result: await balanceServerRepository.saveQuestions(parsed.value, resetRound === true) };
}

/** 진행자 코드 저장 (빈 글자면 환경변수 코드를 씀) */
export async function saveBalanceHostCodeAction(hostCode: string): Promise<void> {
  await requireAdminPermission(GROUP);
  if (typeof hostCode !== "string") throw new Error("진행자 코드 형식이 올바르지 않습니다.");
  await balanceServerRepository.saveHostCode(hostCode.trim().slice(0, HOST_CODE_MAX_LENGTH));
}

/** 토론 단계별 시간 저장 (초, 다음에 시작하는 단계부터 적용) */
export async function saveBalanceStageSecsAction(stageSecs: number[]): Promise<{ error?: string }> {
  await requireAdminPermission(GROUP);
  const parsed = parseStageSecs(stageSecs);
  if (!parsed.ok) return { error: parsed.error };
  await balanceServerRepository.saveStageSecs(parsed.value);
  return {};
}
