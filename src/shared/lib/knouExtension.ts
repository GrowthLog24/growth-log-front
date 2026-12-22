/**
 * 어드민 ↔ "Growth Log 방송대 게시 도우미" Chrome 확장 프로그램 통신
 *
 * 확장은 manifest의 `externally_connectable`에 등록된 어드민 주소에서만 메시지를 받습니다.
 * 확장 ID는 manifest의 `key`로 고정되어 있고, 웹 스토어 배포처럼 ID가 바뀌면
 * `NEXT_PUBLIC_KNOU_EXTENSION_ID` 환경변수로 덮어씁니다.
 */

import extensionManifest from "../../../extensions/knou-publisher/manifest.json";
import type { PromotionBoard } from "@/domain/entities";
import type { KnouListedPost } from "@/domain/knouPromotion/records";

/** `extensions/knou-publisher/manifest.json`의 `key`로 정해지는 확장 ID */
export const KNOU_EXTENSION_ID = process.env.NEXT_PUBLIC_KNOU_EXTENSION_ID || "ngnjgokelocjpmdodmdbolofommndalp";

/** 지금 배포된 어드민과 짝이 맞는 확장 버전 */
export const KNOU_EXTENSION_VERSION: string = extensionManifest.version;

/** 확장 안의 게시판 처리 상태 */
export type KnouBoardJobStatus =
  | "waiting"
  | "working"
  | "checked"
  | "filled"
  | "submitted"
  | "failed"
  | "needsCheck"
  | "notSubmitted"
  | "cancelled";

/** 확장 안의 게시판 처리 결과 */
export interface KnouBoardJobItem {
  boardId: string;
  name: string;
  boardUrl: string;
  regionName: string;
  status: KnouBoardJobStatus;
  message: string;
  code?: string;
  postUrl: string;
  /** 등록을 확인한 시각 (ISO 문자열, 등록 전이면 빈 문자열) */
  submittedAt: string;
  /** 1페이지 확인 작업: 그로스로그 글이 있었는지 (확인 전이면 null) */
  found?: boolean | null;
  /** 1페이지 확인 작업: 찾은 그로스로그 글 (최대 5개) */
  matches?: { title: string; href: string }[];
  /** 1페이지 확인 작업: 제목 검색으로 찾은 그로스로그 글 (조회수·링크 맞추기에 씀) */
  posts?: KnouListedPost[];
  /** 게시 작업: 등록 직후 목록에 표시된 조회수 */
  views?: number | null;
  /** 1페이지 확인 시각 (ISO 문자열) */
  checkedAt?: string;
  /** 어드민이 Firestore에 기록했는지 */
  recorded: boolean;
  tabId: number | null;
  log: string[];
}

/** 확장에 보관된 게시 작업 */
export interface KnouJob {
  id: string;
  /** post: 게시, check: 1페이지 확인 */
  kind: "post" | "check";
  createdAt: string;
  status: "running" | "paused" | "done";
  pauseReason?: string;
  cancelRequested: boolean;
  autoSubmit: boolean;
  campaignId: string;
  campaignLabel: string;
  round: number;
  title: string;
  boards: KnouBoardJobItem[];
}

/** 확장에 보내는 게시 작업 */
export interface KnouJobRequest {
  kind: "post";
  campaignId: string;
  campaignLabel: string;
  round: number;
  title: string;
  html: string;
  autoSubmit: boolean;
  boards: { boardId: string; name: string; boardUrl: string; regionName: string }[];
}

type ExtensionResponse = { ok: boolean; message?: string } & Record<string, unknown>;

type ChromeRuntime = {
  sendMessage: (extensionId: string, message: unknown, callback: (response: unknown) => void) => void;
  lastError?: { message?: string };
};

function chromeRuntime(): ChromeRuntime | null {
  if (typeof window === "undefined") return null;
  const runtime = (window as unknown as { chrome?: { runtime?: ChromeRuntime } }).chrome?.runtime;
  return runtime && typeof runtime.sendMessage === "function" ? runtime : null;
}

/**
 * 확장에 메시지를 보내고 응답을 받습니다.
 *
 * @param {Record<string, unknown>} message - `{ type, ... }` 형태의 요청
 * @param {number} [timeoutMs=5000] - 응답 대기 시간
 * @returns {Promise<ExtensionResponse>} 확장 응답
 * @throws {Error} 확장이 없거나, 응답이 없거나, 확장이 거절한 경우
 */
export function sendToKnouExtension(message: Record<string, unknown>, timeoutMs = 5000): Promise<ExtensionResponse> {
  const runtime = chromeRuntime();
  if (!runtime) {
    return Promise.reject(new Error("확장 프로그램을 찾을 수 없습니다. Chrome에서 방송대 게시 도우미를 설치해 주세요."));
  }
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("확장 프로그램이 응답하지 않습니다.")), timeoutMs);
    try {
      runtime.sendMessage(KNOU_EXTENSION_ID, message, (response) => {
        clearTimeout(timer);
        const lastError = runtime.lastError;
        if (lastError) {
          reject(new Error("확장 프로그램을 찾을 수 없습니다. 설치·사용 설정을 확인해 주세요."));
          return;
        }
        const result = response as ExtensionResponse | undefined;
        if (!result) {
          reject(new Error("확장 프로그램 응답이 비었습니다."));
          return;
        }
        if (!result.ok) {
          reject(new Error(result.message || "확장 프로그램이 요청을 처리하지 못했습니다."));
          return;
        }
        resolve(result);
      });
    } catch (error) {
      clearTimeout(timer);
      reject(error instanceof Error ? error : new Error(String(error)));
    }
  });
}

/**
 * ISO 시각을 한국 날짜(YYYY-MM-DD)로 바꿉니다. 게시 기록의 게시일로 씁니다.
 *
 * @param {string} iso - ISO 시각 (빈 값이면 빈 문자열)
 * @returns {string} 한국 날짜 또는 빈 문자열
 *
 * @example
 * toKstDate("2026-12-22T16:30:00.000Z"); // => "2026-12-23"
 */
export function toKstDate(iso: string): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Seoul" }).format(date);
}

/**
 * 아직 Firestore에 기록하지 않은 결과를 고릅니다. 게시 작업은 등록 완료, 1페이지 확인 작업은 확인 완료가 대상입니다.
 *
 * @param {KnouJob | null} job - 확장의 작업
 * @returns {KnouBoardJobItem[]} 기록할 게시판
 */
export function pendingRecords(job: KnouJob | null): KnouBoardJobItem[] {
  if (!job) return [];
  const done = job.kind === "check" ? "checked" : "submitted";
  return job.boards.filter((board) => board.status === done && !board.recorded);
}

/**
 * 작업을 계속 지켜봐야 하는지 판단합니다. 진행·일시정지 중이거나, 사람이 등록하기를 기다리는 탭이 있으면 true.
 *
 * @param {KnouJob | null} job - 확장의 게시 작업
 * @returns {boolean} 계속 조회해야 하면 true
 */
export function shouldWatchJob(job: KnouJob | null): boolean {
  if (!job) return false;
  if (job.status !== "done") return true;
  if (pendingRecords(job).length > 0) return true;
  return job.boards.some((board) => board.status === "filled" || board.status === "working");
}

/** 화면에 보여 줄 게시판 처리 상태 이름 */
export const KNOU_JOB_STATUS_LABELS: Record<KnouBoardJobStatus, string> = {
  waiting: "대기",
  working: "진행 중",
  checked: "확인 완료",
  filled: "등록 대기",
  submitted: "등록 완료",
  failed: "실패",
  needsCheck: "확인 필요",
  notSubmitted: "등록 안 함",
  cancelled: "취소",
};

/**
 * 고른 게시판을 이번 게시 작업 대상과 건너뛸 곳으로 나눕니다.
 * 게시판 주소가 없거나, 같은 홍보 묶음·차수 기록이 이미 있는 곳은 중복 게시를 막기 위해 건너뜁니다.
 *
 * @param {readonly PromotionBoard[]} boards - 표에서 고른 게시판 (선택한 홍보 묶음의 기록이 담긴 것)
 * @param {number} round - 이번 차수
 * @returns 작업 대상, 이미 기록이 있는 곳 이름, 주소가 없는 곳 이름
 */
export function splitBoardsForJob(
  boards: readonly PromotionBoard[],
  round: number,
): { targets: KnouJobRequest["boards"]; alreadyPosted: string[]; noLink: string[] } {
  const targets: KnouJobRequest["boards"] = [];
  const alreadyPosted: string[] = [];
  const noLink: string[] = [];
  for (const board of boards) {
    if (!board.boardUrl) {
      noLink.push(board.name);
      continue;
    }
    const posted = board.postings.some((posting) => posting.round === round && (posting.postUrl || posting.postedAt));
    if (posted) {
      alreadyPosted.push(board.name);
      continue;
    }
    targets.push({
      boardId: board.id,
      name: board.name,
      boardUrl: board.boardUrl,
      // 지역대학 게시판은 글쓰기 화면에서 분류(지역)를 골라야 합니다. 게시판 이름(예: 부산지역대학)으로 찾습니다.
      regionName: board.type === "지역대학" ? board.name : "",
    });
  }
  return { targets, alreadyPosted, noLink };
}
