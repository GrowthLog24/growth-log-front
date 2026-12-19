/**
 * 송년회 밸런스게임 투표·진행·질문 편집 규칙
 */

import {
  BALANCE_CHOICE_MAX_LENGTH,
  BALANCE_QUESTION_MAX_COUNT,
  BALANCE_TITLE_MAX_LENGTH,
  type BalanceQuestion,
} from "./questions";

/** 선택지 */
export type BalanceChoice = "A" | "B";

/** 질문 이동 동작 */
export type BalanceMoveAction = "next" | "prev" | "reset";

/** 타이머 동작: 다음 단계 시작 · 30초 연장 · 지금 단계 바로 끝내기 */
export type BalanceTimerAction = "start" | "extend" | "stop";

/** 진행자 동작 */
export type BalanceHostAction = BalanceMoveAction | BalanceTimerAction;

/** 투표 입력 (검증 끝난 값) */
export interface BalanceVoteInput {
  voterId: string;
  index: number;
  choice: BalanceChoice;
}

/** 검증 결과 */
export type Parsed<T> = { ok: true; value: T } | { ok: false; error: string };

const VOTER_ID_PATTERN = /^[A-Za-z0-9-]{8,64}$/;
const QUESTION_ID_PATTERN = /^[A-Za-z0-9-]{1,40}$/;

/**
 * 질문 번호가 범위 안인지 확인합니다.
 *
 * @param {unknown} index - 질문 번호
 * @param {number} count - 질문 개수
 * @returns {boolean} 0 이상, 질문 개수 미만의 정수면 true
 */
export function isValidQuestionIndex(index: unknown, count: number): index is number {
  return Number.isInteger(index) && (index as number) >= 0 && (index as number) < count;
}

/**
 * 투표 요청 본문을 검증합니다. 질문 번호가 지금 질문인지는 저장할 때 확인합니다.
 *
 * @param {unknown} body - 요청 본문
 * @returns {Parsed<BalanceVoteInput>} 검증 결과
 */
export function parseVoteInput(body: unknown): Parsed<BalanceVoteInput> {
  if (typeof body !== "object" || body === null) return { ok: false, error: "요청 형식이 올바르지 않아요." };
  const { voterId, index, choice } = body as Record<string, unknown>;
  if (typeof voterId !== "string" || !VOTER_ID_PATTERN.test(voterId)) {
    return { ok: false, error: "참가자 정보가 올바르지 않아요. 새로고침해 주세요." };
  }
  if (!isValidQuestionIndex(index, BALANCE_QUESTION_MAX_COUNT)) return { ok: false, error: "없는 질문이에요." };
  if (choice !== "A" && choice !== "B") return { ok: false, error: "A나 B 중에 골라 주세요." };
  return { ok: true, value: { voterId, index, choice } };
}

/**
 * 진행자 동작을 검증합니다.
 *
 * @param {unknown} action - 요청한 동작
 * @returns {boolean} 지원하는 동작이면 true
 */
export function isHostAction(action: unknown): action is BalanceHostAction {
  return isMoveAction(action) || action === "start" || action === "extend" || action === "stop";
}

/**
 * 질문을 옮기는 동작인지 확인합니다. (옮기면 토론 단계가 시작 전으로 돌아갑니다)
 *
 * @param {unknown} action - 동작
 * @returns {boolean} next·prev·reset이면 true
 */
export function isMoveAction(action: unknown): action is BalanceMoveAction {
  return action === "next" || action === "prev" || action === "reset";
}

/**
 * 남은 시간을 "1:05"처럼 바꿉니다. (올림, 음수는 0:00)
 *
 * @param {number} ms - 남은 밀리초
 * @returns {string} 분:초
 */
export function formatCountdown(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const min = Math.floor(total / 60);
  const sec = total % 60;
  return `${min}:${String(sec).padStart(2, "0")}`;
}

/**
 * 쓸 진행자 코드를 정합니다. 어드민에서 저장한 코드가 있으면 그것을, 없으면 환경변수를 씁니다.
 *
 * @param {string | null | undefined} savedCode - 어드민에서 저장한 코드
 * @param {string | undefined} envCode - 환경변수 BALANCE_HOST_CODE
 * @returns {string} 진행자 코드 (둘 다 없으면 빈 글자)
 */
export function resolveHostCode(savedCode: string | null | undefined, envCode: string | undefined): string {
  return savedCode?.trim() || envCode?.trim() || "";
}

/**
 * 진행자 코드를 확인합니다. 기대하는 코드가 비어 있으면 항상 거절합니다.
 *
 * @param {unknown} code - 입력한 코드
 * @param {string} expected - 진행자 코드 (resolveHostCode 결과)
 * @returns {boolean} 일치하면 true
 */
export function isValidHostCode(code: unknown, expected: string | undefined): boolean {
  if (!expected || typeof code !== "string") return false;
  const given = code.trim();
  if (given.length !== expected.length) return false;
  // 글자마다 비교 시간이 같도록 끝까지 돌며 차이를 모읍니다
  let diff = 0;
  for (let i = 0; i < expected.length; i++) {
    diff |= given.charCodeAt(i) ^ expected.charCodeAt(i);
  }
  return diff === 0;
}

/**
 * 진행자 동작을 적용한 다음 질문 번호를 구합니다.
 *
 * @param {number} current - 지금 질문 번호
 * @param {BalanceHostAction} action - 동작
 * @param {number} count - 질문 개수 (1 이상)
 * @returns {number} 바뀐 질문 번호 (범위를 벗어나지 않음, reset은 0)
 */
export function nextIndex(current: number, action: BalanceMoveAction, count: number): number {
  const last = Math.max(count - 1, 0);
  if (action === "reset") return 0;
  if (action === "next") return Math.min(current + 1, last);
  return Math.min(Math.max(current - 1, 0), last);
}

/**
 * 저장된 질문 번호를 질문 개수 안으로 맞춥니다. (질문이 줄었을 때 화면이 깨지지 않게)
 *
 * @param {number} index - 저장된 번호
 * @param {number} count - 질문 개수
 * @returns {number} 0 ~ count-1 범위의 번호
 */
export function clampQuestionIndex(index: number, count: number): number {
  if (!Number.isInteger(index) || index < 0) return 0;
  return Math.min(index, Math.max(count - 1, 0));
}

/**
 * 어드민에서 보낸 질문 목록을 검증·정리합니다. 앞뒤 공백을 지웁니다.
 *
 * @param {unknown} input - 질문 목록
 * @returns {Parsed<BalanceQuestion[]>} 검증 결과 (실패하면 몇 번 질문이 문제인지 알려 줌)
 */
export function parseBalanceQuestions(input: unknown): Parsed<BalanceQuestion[]> {
  if (!Array.isArray(input) || input.length === 0) return { ok: false, error: "질문을 한 개 이상 넣어 주세요." };
  if (input.length > BALANCE_QUESTION_MAX_COUNT) {
    return { ok: false, error: `질문은 ${BALANCE_QUESTION_MAX_COUNT}개까지 넣을 수 있어요.` };
  }
  const result: BalanceQuestion[] = [];
  const ids = new Set<string>();
  for (let i = 0; i < input.length; i++) {
    const raw = input[i] as Record<string, unknown> | null;
    const no = i + 1;
    if (typeof raw !== "object" || raw === null) return { ok: false, error: `${no}번 질문 형식이 올바르지 않아요.` };
    const { id, title, a, b } = raw;
    if (typeof id !== "string" || !QUESTION_ID_PATTERN.test(id) || ids.has(id)) {
      return { ok: false, error: `${no}번 질문 ID가 올바르지 않아요. 새로고침 후 다시 해 주세요.` };
    }
    const clean = {
      title: typeof title === "string" ? title.trim() : "",
      a: typeof a === "string" ? a.trim() : "",
      b: typeof b === "string" ? b.trim() : "",
    };
    if (!clean.title || !clean.a || !clean.b) return { ok: false, error: `${no}번 질문의 빈 칸을 채워 주세요.` };
    if (clean.title.length > BALANCE_TITLE_MAX_LENGTH) {
      return { ok: false, error: `${no}번 질문은 ${BALANCE_TITLE_MAX_LENGTH}자까지 쓸 수 있어요.` };
    }
    if (clean.a.length > BALANCE_CHOICE_MAX_LENGTH || clean.b.length > BALANCE_CHOICE_MAX_LENGTH) {
      return { ok: false, error: `${no}번 선택지는 ${BALANCE_CHOICE_MAX_LENGTH}자까지 쓸 수 있어요.` };
    }
    ids.add(id);
    result.push({ id, ...clean });
  }
  return { ok: true, value: result };
}

/**
 * 두 질문 목록의 순서(ID 나열)가 같은지 봅니다. 문구만 바뀌었으면 true.
 *
 * 표는 "판 번호 + 질문 순서"로 묶여 있어서, 순서·개수가 바뀌면 진행 중인 판의 표가 다른 질문에 붙습니다.
 *
 * @param {readonly BalanceQuestion[]} before - 저장돼 있던 질문
 * @param {readonly BalanceQuestion[]} after - 새 질문
 * @returns {boolean} 개수와 순서가 같으면 true
 */
export function hasSameQuestionOrder(before: readonly BalanceQuestion[], after: readonly BalanceQuestion[]): boolean {
  if (before.length !== after.length) return false;
  for (let i = 0; i < before.length; i++) {
    if (before[i].id !== after[i].id) return false;
  }
  return true;
}

/**
 * 득표율(%)을 정수로 구합니다. 표가 없으면 둘 다 50으로 둡니다.
 *
 * @param {{ A: number; B: number }} counts - 표 수
 * @returns {{ a: number; b: number; total: number }} 득표율과 전체 표 수
 */
export function percent(counts: { readonly A: number; readonly B: number }): { a: number; b: number; total: number } {
  const total = counts.A + counts.B;
  if (total === 0) return { a: 50, b: 50, total };
  const a = Math.round((counts.A / total) * 100);
  return { a, b: 100 - a, total };
}
