/**
 * 밸런스게임 토론 단계와 타이머 규칙
 *
 * 질문 하나(한 판)는 작전 타임 → A팀 발언 → B팀 발언 → A팀 반박 → B팀 반박 순서로 진행합니다.
 * 진행자가 단계마다 시작을 누르고, 단계가 끝나면 다음 단계를 시작할 때까지 멈춰 있습니다.
 * 투표는 질문이 뜬 때부터 마지막 단계가 끝날 때까지 언제든 할 수 있습니다.
 */

import type { BalanceTimerAction, Parsed } from "./rules";

/** 토론 단계 */
export interface BalanceStage {
  /** 화면에 보이는 이름 */
  label: string;
  /** 기본 시간 (초) */
  defaultSec: number;
  /** 발언하는 팀 (작전 타임은 없음) */
  team: "A" | "B" | null;
}

/** 토론 단계 (순서 고정, 시간만 어드민에서 바꿈) */
export const BALANCE_STAGES: readonly BalanceStage[] = [
  { label: "작전 타임", defaultSec: 60, team: null },
  { label: "A팀 발언", defaultSec: 60, team: "A" },
  { label: "B팀 발언", defaultSec: 60, team: "B" },
  { label: "A팀 반박", defaultSec: 30, team: "A" },
  { label: "B팀 반박", defaultSec: 30, team: "B" },
];

/** 단계 시간 범위 (초) */
export const BALANCE_STAGE_MIN_SEC = 10;
export const BALANCE_STAGE_MAX_SEC = 600;
/** 연장 버튼 한 번에 늘리는 시간 (초) */
export const BALANCE_EXTEND_SEC = 30;

/**
 * 토론 진행 상태 (지금 질문)
 * - stage: 마지막으로 시작한 단계 번호 (0부터). 아직 시작하지 않았으면 -1
 * - endsAt: 그 단계가 끝나는 시각 (epoch ms). 시작 전이면 null
 */
export interface BalanceTimer {
  stage: number;
  endsAt: number | null;
}

/** 시작 전 타이머 */
export const BALANCE_TIMER_IDLE: BalanceTimer = { stage: -1, endsAt: null };

/**
 * 토론 진행 단계
 * - ready: 첫 단계 시작 전
 * - running: 단계 진행 중
 * - between: 단계가 끝나고 다음 단계 시작을 기다리는 중
 * - finished: 마지막 단계까지 끝남 (투표 마감)
 */
export type BalancePhase = "ready" | "running" | "between" | "finished";

/**
 * 기본 단계 시간 목록을 만듭니다.
 *
 * @returns {number[]} 단계별 초
 */
export function defaultStageSecs(): number[] {
  return BALANCE_STAGES.map((stage) => stage.defaultSec);
}

/**
 * 단계 시간 입력을 검증합니다.
 *
 * @param {unknown} value - 단계별 초 목록
 * @returns {Parsed<number[]>} 단계 수만큼의 10~600초 정수면 통과
 */
export function parseStageSecs(value: unknown): Parsed<number[]> {
  if (!Array.isArray(value) || value.length !== BALANCE_STAGES.length) {
    return { ok: false, error: "단계 시간 형식이 올바르지 않아요." };
  }
  const result: number[] = [];
  for (let i = 0; i < value.length; i++) {
    const sec = value[i];
    if (!Number.isInteger(sec) || sec < BALANCE_STAGE_MIN_SEC || sec > BALANCE_STAGE_MAX_SEC) {
      return {
        ok: false,
        error: `${BALANCE_STAGES[i].label} 시간은 ${BALANCE_STAGE_MIN_SEC}~${BALANCE_STAGE_MAX_SEC}초 사이 정수로 넣어 주세요.`,
      };
    }
    result.push(sec);
  }
  return { ok: true, value: result };
}

/**
 * 지금 토론 진행 단계를 구합니다.
 *
 * @param {BalanceTimer} timer - 진행 상태
 * @param {number} now - 지금 시각 (epoch ms)
 * @returns {BalancePhase} 진행 단계
 */
export function balancePhase(timer: BalanceTimer, now: number): BalancePhase {
  if (timer.stage < 0 || timer.endsAt === null) return "ready";
  if (now < timer.endsAt) return "running";
  return timer.stage >= BALANCE_STAGES.length - 1 ? "finished" : "between";
}

/**
 * 투표를 받는 단계인지 봅니다. 마지막 단계가 끝나면 막습니다.
 *
 * @param {BalancePhase} phase - 진행 단계
 * @returns {boolean} 받으면 true
 */
export function isVotingOpen(phase: BalancePhase): boolean {
  return phase !== "finished";
}

/**
 * 진행자 타이머 동작을 적용합니다. 할 수 없는 동작이면 null (바꾸지 않음).
 *
 * - start: 다음 단계를 시작 (진행 중이면 무시해서 실수로 건너뛰지 않게 함, 마지막 단계 뒤면 무시)
 * - extend: 지금 단계에 30초를 더함. 이미 끝났으면 지금부터 30초 (마지막 단계면 투표가 다시 열림)
 * - stop: 진행 중인 단계를 지금 끝냄
 *
 * @param {BalanceTimer} timer - 지금 진행 상태
 * @param {BalanceTimerAction} action - 동작
 * @param {number} now - 지금 시각 (epoch ms)
 * @param {readonly number[]} stageSecs - 단계별 초
 * @returns {BalanceTimer | null} 바뀐 진행 상태
 */
export function applyStageAction(
  timer: BalanceTimer,
  action: BalanceTimerAction,
  now: number,
  stageSecs: readonly number[]
): BalanceTimer | null {
  const phase = balancePhase(timer, now);
  if (action === "start") {
    if (phase === "running") return null;
    const next = timer.stage + 1;
    if (next >= BALANCE_STAGES.length) return null;
    const sec = stageSecs[next] ?? BALANCE_STAGES[next].defaultSec;
    return { stage: next, endsAt: now + sec * 1000 };
  }
  if (timer.stage < 0 || timer.endsAt === null) return null;
  if (action === "stop") {
    return phase === "running" ? { stage: timer.stage, endsAt: now } : null;
  }
  const base = timer.endsAt > now ? timer.endsAt : now;
  return { stage: timer.stage, endsAt: base + BALANCE_EXTEND_SEC * 1000 };
}

/**
 * 한 판 전체 토론 시간(초)을 구합니다. (진행 시간 제외)
 *
 * @param {readonly number[]} stageSecs - 단계별 초
 * @returns {number} 합계 초
 */
export function totalStageSec(stageSecs: readonly number[]): number {
  let total = 0;
  for (const sec of stageSecs) total += sec;
  return total;
}
