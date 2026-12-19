import "server-only";

import { FieldValue, type DocumentData } from "firebase-admin/firestore";
import { getAdminDb } from "@/infrastructure/firebase/admin";
import { COLLECTIONS } from "@/infrastructure/firebase/collections";
import { DEFAULT_BALANCE_QUESTIONS, type BalanceQuestion } from "@/domain/balance/questions";
import {
  clampQuestionIndex,
  hasSameQuestionOrder,
  nextIndex,
  parseBalanceQuestions,
  type BalanceHostAction,
  type BalanceVoteInput,
} from "@/domain/balance/rules";
import type { BalanceCounts, BalancePublicState } from "@/domain/balance/types";

/** 진행 상태 (balanceGame/current) */
interface BalanceProgress {
  index: number;
  round: number;
  accepting: boolean;
}

/** 어드민 설정 (balanceGame/settings) */
interface BalanceStoredSettings {
  /** 저장한 질문. 없으면 기본 질문 */
  questions: BalanceQuestion[] | null;
  /** 어드민에서 정한 진행자 코드. 비어 있으면 환경변수 */
  hostCode: string;
}

/** 어드민 화면 데이터 */
export interface BalanceAdminSnapshot extends BalanceProgress {
  questions: BalanceQuestion[];
  /** 어드민에서 질문을 저장한 적이 있는지 */
  questionsSaved: boolean;
  hostCode: string;
  /** 지금 판의 질문별 표 수 (질문 순서대로) */
  results: BalanceCounts[];
}

/** 투표 결과 */
export type BalanceVoteResult = "saved" | "moved" | "closed";

/** 질문 저장 결과. 순서·개수가 바뀌었는데 초기화를 허락하지 않았으면 needsReset */
export type BalanceSaveQuestionsResult = "saved" | "needsReset";

const STATE_DOC_ID = "current";
const SETTINGS_DOC_ID = "settings";
/** 같은 서버 인스턴스에서 상태를 다시 읽지 않는 시간. 폴링이 몰려도 읽기 횟수를 묶어 둡니다 */
const CACHE_MS = 1000;

function toProgress(data: DocumentData | undefined): BalanceProgress {
  const state = data ?? {};
  return {
    index: typeof state.index === "number" ? state.index : 0,
    round: typeof state.round === "number" ? state.round : 0,
    // 한 번도 끈 적이 없으면 받는 중
    accepting: state.accepting !== false,
  };
}

function toSettings(data: DocumentData | undefined): BalanceStoredSettings {
  const parsed = data?.questions ? parseBalanceQuestions(data.questions) : null;
  return {
    questions: parsed?.ok ? parsed.value : null,
    hostCode: typeof data?.hostCode === "string" ? data.hostCode : "",
  };
}

function toCounts(data: DocumentData | undefined): BalanceCounts {
  return { A: Number(data?.A) || 0, B: Number(data?.B) || 0 };
}

/**
 * 송년회 밸런스게임 Repository — 서버 전용 (Firebase Admin SDK)
 *
 * - balanceGame/current : { index, round, accepting }
 * - balanceGame/settings : { questions, hostCode } (진행자 코드가 있어 공개 API로 내보내지 않음)
 * - balanceGame/current/tallies/{round}_{index} : { A, B, round, index }
 * - balanceGame/current/votes/{round}_{index}_{voterId} : { choice }
 *
 * 참가자 이름은 받지 않고, 브라우저가 만든 난수 ID만 씁니다 (한 사람 한 표, 바꾸기 가능).
 */
export class BalanceServerRepository {
  private cache: { at: number; value: BalancePublicState } | null = null;

  private get stateRef() {
    return getAdminDb().collection(COLLECTIONS.BALANCE_GAME).doc(STATE_DOC_ID);
  }

  private get settingsRef() {
    return getAdminDb().collection(COLLECTIONS.BALANCE_GAME).doc(SETTINGS_DOC_ID);
  }

  private tallyRef(round: number, index: number) {
    return this.stateRef.collection("tallies").doc(`${round}_${index}`);
  }

  private voteRef(round: number, index: number, voterId: string) {
    return this.stateRef.collection("votes").doc(`${round}_${index}_${voterId}`);
  }

  /**
   * 현재 질문과 표 수를 가져옵니다. 상태 문서가 없으면 첫 질문, 0판, 받는 중으로 봅니다.
   *
   * @param {boolean} fresh - true면 캐시를 건너뜁니다
   * @returns {Promise<BalancePublicState>} 현재 상태
   */
  async getPublicState(fresh = false): Promise<BalancePublicState> {
    if (!fresh && this.cache && Date.now() - this.cache.at < CACHE_MS) return this.cache.value;
    const [stateSnap, settingsSnap] = await Promise.all([this.stateRef.get(), this.settingsRef.get()]);
    const progress = toProgress(stateSnap.data());
    const questions = toSettings(settingsSnap.data()).questions ?? [...DEFAULT_BALANCE_QUESTIONS];
    const index = clampQuestionIndex(progress.index, questions.length);
    const tally = await this.tallyRef(progress.round, index).get();
    const question = questions[index];
    const value: BalancePublicState = {
      index,
      round: progress.round,
      count: questions.length,
      accepting: progress.accepting,
      question: question ? { title: question.title, a: question.a, b: question.b } : null,
      counts: toCounts(tally.data()),
    };
    this.cache = { at: Date.now(), value };
    return value;
  }

  /**
   * 어드민에서 정한 진행자 코드를 가져옵니다. (없으면 빈 글자)
   *
   * @returns {Promise<string>} 진행자 코드
   */
  async getHostCode(): Promise<string> {
    return toSettings((await this.settingsRef.get()).data()).hostCode;
  }

  /**
   * 투표를 저장합니다. 같은 사람이 다시 누르면 표를 옮깁니다.
   *
   * @param {BalanceVoteInput} input - 검증된 투표
   * @returns {Promise<BalanceVoteResult>} saved: 저장, moved: 이미 다른 질문으로 넘어감, closed: 투표를 받지 않는 중
   */
  async vote(input: BalanceVoteInput): Promise<BalanceVoteResult> {
    const db = getAdminDb();
    const result = await db.runTransaction<BalanceVoteResult>(async (tx) => {
      const progress = toProgress((await tx.get(this.stateRef)).data());
      if (!progress.accepting) return "closed";
      if (progress.index !== input.index) return "moved";

      const { round, index } = progress;
      const voteRef = this.voteRef(round, index, input.voterId);
      const previous = (await tx.get(voteRef)).data()?.choice;
      if (previous === input.choice) return "saved";

      const change: Record<string, unknown> = { [input.choice]: FieldValue.increment(1), round, index };
      if (previous === "A" || previous === "B") change[previous] = FieldValue.increment(-1);
      tx.set(this.tallyRef(round, index), change, { merge: true });
      tx.set(voteRef, { choice: input.choice, at: FieldValue.serverTimestamp() });
      return "saved";
    });
    this.cache = null;
    return result;
  }

  /**
   * 진행자 동작을 적용합니다. reset은 판 번호를 올리고 첫 질문으로 돌아갑니다(이전 표는 남지만 안 셉니다).
   *
   * @param {BalanceHostAction} action - 동작
   * @returns {Promise<BalancePublicState>} 바뀐 상태
   */
  async control(action: BalanceHostAction): Promise<BalancePublicState> {
    const db = getAdminDb();
    await db.runTransaction(async (tx) => {
      const [stateSnap, settingsSnap] = await Promise.all([tx.get(this.stateRef), tx.get(this.settingsRef)]);
      const progress = toProgress(stateSnap.data());
      const count = (toSettings(settingsSnap.data()).questions ?? DEFAULT_BALANCE_QUESTIONS).length;
      const index = nextIndex(clampQuestionIndex(progress.index, count), action, count);
      const round = action === "reset" ? progress.round + 1 : progress.round;
      tx.set(this.stateRef, { index, round, updatedAt: FieldValue.serverTimestamp() }, { merge: true });
    });
    this.cache = null;
    return this.getPublicState(true);
  }

  /**
   * 투표 받기를 켜거나 끕니다.
   *
   * @param {boolean} accepting - 받을지
   */
  async setAccepting(accepting: boolean): Promise<void> {
    await this.stateRef.set({ accepting, updatedAt: FieldValue.serverTimestamp() }, { merge: true });
    this.cache = null;
  }

  /**
   * 질문을 저장합니다.
   *
   * 문구만 바뀌면 바로 저장합니다. 순서·개수가 바뀌면 진행 중인 판의 표가 다른 질문에 붙으므로,
   * resetRound가 true일 때만 저장하면서 새 판(1번 질문, 0표)을 시작합니다.
   *
   * @param {readonly BalanceQuestion[]} questions - 검증된 질문
   * @param {boolean} resetRound - 순서가 바뀌었을 때 새 판으로 시작해도 되는지
   * @returns {Promise<BalanceSaveQuestionsResult>} 저장 결과
   */
  async saveQuestions(questions: readonly BalanceQuestion[], resetRound: boolean): Promise<BalanceSaveQuestionsResult> {
    const db = getAdminDb();
    const result = await db.runTransaction<BalanceSaveQuestionsResult>(async (tx) => {
      const [stateSnap, settingsSnap] = await Promise.all([tx.get(this.stateRef), tx.get(this.settingsRef)]);
      const before = toSettings(settingsSnap.data()).questions ?? DEFAULT_BALANCE_QUESTIONS;
      const sameOrder = hasSameQuestionOrder(before, questions);
      if (!sameOrder && !resetRound) return "needsReset";

      tx.set(
        this.settingsRef,
        { questions: questions.map((q) => ({ ...q })), updatedAt: FieldValue.serverTimestamp() },
        { merge: true },
      );
      if (!sameOrder) {
        const progress = toProgress(stateSnap.data());
        tx.set(this.stateRef, { index: 0, round: progress.round + 1, updatedAt: FieldValue.serverTimestamp() }, { merge: true });
      }
      return "saved";
    });
    this.cache = null;
    return result;
  }

  /**
   * 진행자 코드를 저장합니다. 빈 글자면 환경변수 코드를 씁니다.
   *
   * @param {string} hostCode - 진행자 코드
   */
  async saveHostCode(hostCode: string): Promise<void> {
    await this.settingsRef.set({ hostCode, updatedAt: FieldValue.serverTimestamp() }, { merge: true });
  }

  /**
   * 어드민 화면 데이터를 가져옵니다. (진행자 코드 포함, 공개 API에서 쓰지 않음)
   *
   * @returns {Promise<BalanceAdminSnapshot>} 진행 상태 · 질문 · 지금 판의 질문별 표 수
   */
  async getAdminSnapshot(): Promise<BalanceAdminSnapshot> {
    const [stateSnap, settingsSnap] = await Promise.all([this.stateRef.get(), this.settingsRef.get()]);
    const progress = toProgress(stateSnap.data());
    const settings = toSettings(settingsSnap.data());
    const questions = settings.questions ?? [...DEFAULT_BALANCE_QUESTIONS];

    const results: BalanceCounts[] = questions.map(() => ({ A: 0, B: 0 }));
    const prefix = `${progress.round}_`;
    // 판 수·질문 수가 작아(수십~수백 문서) 전부 읽고 지금 판만 고릅니다
    const tallies = await this.stateRef.collection("tallies").get();
    for (const doc of tallies.docs) {
      if (!doc.id.startsWith(prefix)) continue;
      const index = Number(doc.id.slice(prefix.length));
      if (Number.isInteger(index) && index >= 0 && index < results.length) results[index] = toCounts(doc.data());
    }

    return {
      ...progress,
      index: clampQuestionIndex(progress.index, questions.length),
      questions,
      questionsSaved: settings.questions !== null,
      hostCode: settings.hostCode,
      results,
    };
  }
}

export const balanceServerRepository = new BalanceServerRepository();
