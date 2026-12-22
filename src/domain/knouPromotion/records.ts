import type {
  PromotionBoard,
  PromotionBoardFirstPageStatus,
  PromotionBoardSnapshot,
  PromotionBoardStatus,
  PromotionBoardType,
  PromotionPostingRound,
} from "@/domain/entities";

/**
 * 방송대 홍보 게시판·게시 기록의 Firestore 저장 형태와 변환 규칙
 *
 * - `knouBoards/{boardId}`: 게시판 정보 (회차 기록 없음)
 * - `knouCampaigns/{campaignId}`: 홍보 묶음 (몇 기 · 무슨 홍보). 차수는 묶음마다 1차부터 셉니다.
 * - `knouPostings/{boardId}_{campaignId}_r{round}`: 게시판 × 홍보 묶음 × 차수당 한 건
 *
 * 회차가 늘어도 문서만 늘어나고 게시판 문서 구조는 바뀌지 않습니다.
 * 이 파일은 순수 함수만 두어 서버·스크립트·테스트에서 함께 씁니다.
 */

export const BOARD_TYPES: readonly PromotionBoardType[] = ["학과", "지역대학"];
export const BOARD_STATUSES: readonly PromotionBoardStatus[] = ["준비됨", "확인 필요", "게시판 없음"];
export const FIRST_PAGE_STATUSES: readonly PromotionBoardFirstPageStatus[] = ["O", "X"];

/** 회차 상한 (입력 실수 방지용) */
export const MAX_ROUND = 999;
/** 기수 상한 (입력 실수 방지용) */
export const MAX_COHORT = 999;

/** 홍보 종류. "기타"일 때만 `kindDetail`에 직접 적습니다. */
export const CAMPAIGN_KINDS = ["신입 모집", "행사", "기타"] as const;
export type CampaignKind = (typeof CAMPAIGN_KINDS)[number];

const CAMPAIGN_KIND_KEYS: Record<CampaignKind, string> = { "신입 모집": "recruit", 행사: "event", 기타: "other" };

/** `knouCampaigns` 문서 필드 */
export interface KnouCampaignDoc {
  /** 몇 기 홍보인지 (1 이상) */
  cohort: number;
  kind: CampaignKind;
  /** 종류가 "기타"일 때 적는 설명 (그 외에는 빈 문자열) */
  kindDetail: string;
}

/** 화면에서 쓰는 홍보 묶음 */
export interface KnouCampaign extends KnouCampaignDoc {
  id: string;
  /** 예: "6기 신입 모집" */
  label: string;
}

/** 어드민 게시판 화면 데이터: 홍보 묶음 목록 + 고른 묶음의 게시판 스냅샷 */
export interface KnouBoardView {
  campaigns: KnouCampaign[];
  /** 스냅샷의 차수 기록이 속한 홍보 묶음 (묶음이 하나도 없으면 null) */
  campaignId: string | null;
  snapshot: PromotionBoardSnapshot;
}

/** `knouBoards` 문서 필드 */
export interface KnouBoardDoc {
  type: PromotionBoardType;
  group: string;
  name: string;
  boardName: string;
  status: PromotionBoardStatus;
  firstPageStatus: PromotionBoardFirstPageStatus;
  homepageUrl: string;
  boardUrl: string;
  /** 확인일 (YYYY-MM-DD 또는 빈 문자열) */
  lastChecked: string;
  note: string;
  /** 운영 시트의 `총계` 값 (화면에는 쓰지 않고 차수별 조회수 합계를 보여 줌) */
  totalPosts: number | null;
  /** 목록 정렬 순서 (작을수록 앞) */
  sortOrder: number;
}

/** `knouPostings` 문서 필드 */
export interface KnouPostingDoc {
  boardId: string;
  /** 홍보 묶음 ID (`knouCampaigns` 문서 ID) */
  campaignId: string;
  /** 홍보 묶음 안에서의 차수 */
  round: number;
  /** 게시일 (YYYY-MM-DD 또는 빈 문자열) */
  postedAt: string;
  title: string;
  postUrl: string;
  /** 조회수 (운영 시트의 `N차 소계`) */
  count: number | null;
}

/** ID가 붙은 문서 */
export interface WithId<T> {
  id: string;
  data: T;
}

/**
 * 홍보 묶음 문서 ID를 만듭니다. 같은 기수·종류(·기타 설명)는 항상 같은 ID가 되어 중복으로 생기지 않습니다.
 *
 * @param {KnouCampaignDoc} campaign - 기수·종류·기타 설명
 * @returns {string} 예: `6-recruit`, `7-event`, `7-other-그로스톡`
 *
 * @example
 * campaignDocId({ cohort: 6, kind: "신입 모집", kindDetail: "" }); // => "6-recruit"
 */
export function campaignDocId(campaign: KnouCampaignDoc): string {
  const base = `${campaign.cohort}-${CAMPAIGN_KIND_KEYS[campaign.kind]}`;
  if (campaign.kind !== "기타") return base;
  const slug = campaign.kindDetail.trim().replace(/[\s/.]+/g, "-").replace(/^-+|-+$/g, "");
  return slug ? `${base}-${slug}` : base;
}

/**
 * 홍보 묶음을 사람이 읽는 이름으로 바꿉니다.
 *
 * @param {KnouCampaignDoc} campaign - 기수·종류·기타 설명
 * @returns {string} 예: "6기 신입 모집", "7기 그로스톡"
 */
export function campaignLabel(campaign: KnouCampaignDoc): string {
  const kind = campaign.kind === "기타" && campaign.kindDetail ? campaign.kindDetail : campaign.kind;
  return `${campaign.cohort}기 ${kind}`;
}

/**
 * 홍보 묶음을 최신 기수부터, 같은 기수는 종류 순서대로 정렬합니다.
 *
 * @param {readonly KnouCampaign[]} campaigns - 정렬할 묶음
 * @returns {KnouCampaign[]} 정렬된 새 배열
 */
export function sortCampaigns(campaigns: readonly KnouCampaign[]): KnouCampaign[] {
  return [...campaigns].sort(
    (a, b) =>
      b.cohort - a.cohort ||
      CAMPAIGN_KINDS.indexOf(a.kind) - CAMPAIGN_KINDS.indexOf(b.kind) ||
      a.label.localeCompare(b.label),
  );
}

/**
 * 게시 기록 문서 ID를 만듭니다. 게시판 × 홍보 묶음 × 차수당 한 건이라 같은 차수를 다시 기록하면 덮어씁니다.
 *
 * @param {string} boardId - 게시판 문서 ID
 * @param {string} campaignId - 홍보 묶음 ID
 * @param {number} round - 차수 (1 이상)
 * @returns {string} `${boardId}_${campaignId}_r${round}`
 *
 * @example
 * postingDocId("department-1", "6-recruit", 3); // => "department-1_6-recruit_r3"
 */
export function postingDocId(boardId: string, campaignId: string, round: number): string {
  return `${boardId}_${campaignId}_r${round}`;
}

/**
 * 방송대(`knou.ac.kr` 및 하위 도메인) HTTPS 주소인지 확인합니다.
 *
 * @param {unknown} value - 검사할 값
 * @returns {boolean} 방송대 HTTPS 주소면 true
 */
export function isKnouUrl(value: unknown): value is string {
  if (typeof value !== "string") return false;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && (url.hostname === "knou.ac.kr" || url.hostname.endsWith(".knou.ac.kr"));
  } catch {
    return false;
  }
}

function hasPostingContent(posting: PromotionPostingRound): boolean {
  return Boolean(posting.postedAt || posting.title || posting.postUrl || posting.count !== null);
}

/**
 * 시트에서 읽은 게시판 목록을 Firestore 문서 묶음으로 나눕니다. 내용이 하나도 없는 회차는 저장하지 않습니다.
 *
 * @param {readonly PromotionBoard[]} boards - 시트 스냅샷의 게시판 목록 (시트 순서대로)
 * @param {string} campaignId - 시트의 차수 기록이 속한 홍보 묶음 ID
 * @returns {{ boards: WithId<KnouBoardDoc>[]; postings: WithId<KnouPostingDoc>[] }} 저장할 문서
 */
export function splitBoardsForStorage(boards: readonly PromotionBoard[], campaignId: string): {
  boards: WithId<KnouBoardDoc>[];
  postings: WithId<KnouPostingDoc>[];
} {
  const boardDocs: WithId<KnouBoardDoc>[] = [];
  const postingDocs: WithId<KnouPostingDoc>[] = [];

  boards.forEach((board, index) => {
    boardDocs.push({
      id: board.id,
      data: {
        type: board.type,
        group: board.group,
        name: board.name,
        boardName: board.boardName,
        status: board.status,
        firstPageStatus: board.firstPageStatus,
        homepageUrl: board.homepageUrl,
        boardUrl: board.boardUrl,
        lastChecked: board.lastChecked,
        note: board.note,
        totalPosts: board.totalPosts,
        sortOrder: (index + 1) * 10,
      },
    });

    for (const posting of board.postings) {
      if (!hasPostingContent(posting)) continue;
      postingDocs.push({
        id: postingDocId(board.id, campaignId, posting.round),
        data: {
          boardId: board.id,
          campaignId,
          round: posting.round,
          postedAt: posting.postedAt,
          title: posting.title,
          postUrl: posting.postUrl,
          count: posting.count,
        },
      });
    }
  });

  return { boards: boardDocs, postings: postingDocs };
}

/**
 * Firestore 문서를 화면용 스냅샷으로 합칩니다. 게시 기록은 한 홍보 묶음의 것만 넘겨야 합니다.
 * 회차 목록은 기록이 있는 회차를 모두 모은 것이고, 각 게시판은 모든 회차 칸을 가집니다(기록이 없으면 빈 값).
 *
 * @param {readonly WithId<KnouBoardDoc>[]} boards - 게시판 문서
 * @param {readonly WithId<KnouPostingDoc>[]} postings - 게시 기록 문서
 * @param {string} syncedAt - 조회 시각 (ISO 문자열)
 * @returns {PromotionBoardSnapshot} 화면용 스냅샷
 */
export function buildBoardSnapshot(
  boards: readonly WithId<KnouBoardDoc>[],
  postings: readonly WithId<KnouPostingDoc>[],
  syncedAt: string,
): PromotionBoardSnapshot {
  const roundSet = new Set<number>();
  const postingsByBoard = new Map<string, Map<number, KnouPostingDoc>>();
  for (const { data } of postings) {
    roundSet.add(data.round);
    let byRound = postingsByBoard.get(data.boardId);
    if (!byRound) {
      byRound = new Map();
      postingsByBoard.set(data.boardId, byRound);
    }
    byRound.set(data.round, data);
  }
  const postRounds = [...roundSet].sort((a, b) => a - b);

  const sortedBoards = [...boards].sort(
    (a, b) => a.data.sortOrder - b.data.sortOrder || a.id.localeCompare(b.id),
  );

  const result: PromotionBoard[] = [];
  for (const { id, data } of sortedBoards) {
    const byRound = postingsByBoard.get(id);
    const roundPostings: PromotionPostingRound[] = [];
    // 총 조회수는 저장된 값 대신, 보고 있는 홍보 묶음의 차수별 조회수를 더합니다.
    let totalViews: number | null = null;
    for (const round of postRounds) {
      const posting = byRound?.get(round);
      if (posting && posting.count !== null) totalViews = (totalViews ?? 0) + posting.count;
      roundPostings.push({
        round,
        postedAt: posting?.postedAt ?? "",
        title: posting?.title ?? "",
        postUrl: posting?.postUrl ?? "",
        count: posting?.count ?? null,
      });
    }
    result.push({
      id,
      group: data.group,
      name: data.name,
      type: data.type,
      firstPageStatus: data.firstPageStatus,
      boardName: data.boardName,
      status: data.status,
      homepageUrl: data.homepageUrl,
      boardUrl: data.boardUrl,
      lastChecked: data.lastChecked,
      note: data.note,
      totalPosts: totalViews,
      postings: roundPostings,
    });
  }

  return {
    source: "firestore",
    sourceLabel: "Firestore",
    syncedAt,
    postRounds,
    boards: result,
  };
}

// ==================== 조회수·링크 맞추기 ====================

/** 방송대 게시판 목록에서 읽은 글 */
export interface KnouListedPost {
  /** 방송대 글 번호 */
  number: number;
  href: string;
  /** 작성일 (YYYY-MM-DD) */
  date: string;
  views: number | null;
}

/**
 * 방송대 글 주소에서 글 번호를 뽑습니다. 경로형과 `enc`(base64)형을 모두 처리합니다.
 *
 * @param {string} href - 글 주소
 * @returns {number | null} 글 번호 (글 주소가 아니면 null)
 *
 * @example
 * knouArticleNo("https://korean.knou.ac.kr/bbs/korean/2185/806356/artclView.do"); // => 806356
 */
export function knouArticleNo(href: string): number | null {
  try {
    const url = new URL(href);
    const enc = url.searchParams.get("enc");
    const path = enc ? decodeURIComponent(atob(enc)) : url.pathname;
    const match = /\/(\d+)\/artclView\.do/.exec(path);
    return match ? Number(match[1]) : null;
  } catch {
    return null;
  }
}

function isWithinOneDay(a: string, b: string): boolean {
  return Math.abs(Date.parse(a) - Date.parse(b)) <= 24 * 60 * 60 * 1000;
}

/**
 * 게시 기록을 실제 목록의 글과 맞춰, 바꿀 값만 돌려줍니다.
 * - 링크가 맞으면 조회수만 갱신합니다.
 * - 링크가 이 게시판 글이 아니거나(다른 지역 글) 게시일이 다르면, 게시일이 하루 이내인 글이 딱 하나일 때만 그 글로 바꿉니다.
 *
 * @param {readonly WithId<KnouPostingDoc>[]} postings - 한 게시판의 게시 기록
 * @param {readonly KnouListedPost[]} posts - 그 게시판의 그로스로그 글
 * @returns {WithId<Partial<Pick<KnouPostingDoc, "postUrl" | "count">>>[]} 바꿀 기록
 */
export function reconcilePostings(
  postings: readonly WithId<KnouPostingDoc>[],
  posts: readonly KnouListedPost[],
): WithId<Partial<Pick<KnouPostingDoc, "postUrl" | "count">>>[] {
  const byNumber = new Map(posts.map((post) => [post.number, post]));
  const matched = new Map<string, KnouListedPost>();
  const used = new Set<number>();
  const linkedPost = (posting: KnouPostingDoc) => byNumber.get(knouArticleNo(posting.postUrl) ?? -1);

  for (const { id, data } of postings) {
    const post = linkedPost(data);
    if (!post || (data.postedAt && !isWithinOneDay(data.postedAt, post.date))) continue;
    matched.set(id, post);
    used.add(post.number);
  }

  const changes: WithId<Partial<Pick<KnouPostingDoc, "postUrl" | "count">>>[] = [];
  for (const { id, data } of postings) {
    let post = matched.get(id);
    const relink = !post;
    if (!post && data.postedAt) {
      const candidates = posts.filter((item) => !used.has(item.number) && isWithinOneDay(data.postedAt, item.date));
      if (candidates.length === 1) {
        post = candidates[0];
        used.add(post.number);
      }
    }
    if (!post) continue;
    const change: Partial<Pick<KnouPostingDoc, "postUrl" | "count">> = {};
    if (relink) {
      change.postUrl = post.href;
      change.count = post.views;
    } else if (post.views !== null && post.views !== data.count) {
      change.count = post.views;
    }
    if (Object.keys(change).length > 0) changes.push({ id, data: change });
  }
  return changes;
}

// ==================== 입력 검증 (Server Action용) ====================

function field(input: Record<string, unknown>, key: string, maxLength: number, label: string): string {
  const value = input[key] ?? "";
  if (typeof value !== "string") throw new Error(`${label} 형식이 올바르지 않습니다.`);
  const trimmed = value.trim();
  if (trimmed.length > maxLength) throw new Error(`${label}은(는) ${maxLength}자 이하로 입력해 주세요.`);
  return trimmed;
}

function oneOf<T extends string>(value: unknown, options: readonly T[], label: string): T {
  if (typeof value === "string" && (options as readonly string[]).includes(value)) return value as T;
  throw new Error(`${label} 값이 올바르지 않습니다.`);
}

function optionalKnouUrl(input: Record<string, unknown>, key: string, label: string): string {
  const value = field(input, key, 2000, label);
  if (value && !isKnouUrl(value)) throw new Error(`${label}은(는) 방송대(knou.ac.kr) https 주소만 입력할 수 있습니다.`);
  return value;
}

function optionalDate(input: Record<string, unknown>, key: string, label: string): string {
  const value = field(input, key, 10, label);
  if (value && !/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new Error(`${label}은(는) YYYY-MM-DD 형식으로 입력해 주세요.`);
  return value;
}

function optionalCount(value: unknown, label: string): number | null {
  if (value === null || value === undefined || value === "") return null;
  const number = Number(value);
  if (!Number.isInteger(number) || number < 0) throw new Error(`${label}은(는) 0 이상의 정수로 입력해 주세요.`);
  return number;
}

function asRecord(input: unknown): Record<string, unknown> {
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    throw new Error("저장할 데이터 형식이 올바르지 않습니다.");
  }
  return input as Record<string, unknown>;
}

/** 어드민에서 편집할 수 있는 게시판 필드 (정렬 순서는 저장소가 관리) */
export type KnouBoardInput = Omit<KnouBoardDoc, "sortOrder">;

/**
 * 어드민에서 보낸 게시판 입력값을 검증해 저장 형태로 바꿉니다.
 *
 * @param {unknown} input - 클라이언트가 보낸 값
 * @returns {KnouBoardInput} 검증된 게시판 필드
 * @throws {Error} 필수값 누락, 허용되지 않은 값, 방송대가 아닌 주소인 경우
 */
export function parseBoardInput(input: unknown): KnouBoardInput {
  const record = asRecord(input);
  const name = field(record, "name", 100, "게시판 이름");
  if (!name) throw new Error("게시판 이름을 입력해 주세요.");

  return {
    type: oneOf(record.type, BOARD_TYPES, "구분"),
    group: field(record, "group", 100, "소속"),
    name,
    boardName: field(record, "boardName", 100, "게시판 명칭"),
    status: oneOf(record.status, BOARD_STATUSES, "확인 상태"),
    firstPageStatus: oneOf(record.firstPageStatus, FIRST_PAGE_STATUSES, "1p 게시 여부"),
    homepageUrl: optionalKnouUrl(record, "homepageUrl", "대표 홈페이지"),
    boardUrl: optionalKnouUrl(record, "boardUrl", "게시판 링크"),
    lastChecked: optionalDate(record, "lastChecked", "확인일"),
    note: field(record, "note", 500, "비고"),
    totalPosts: optionalCount(record.totalPosts, "총계"),
  };
}

/**
 * 어드민에서 보낸 홍보 묶음 입력값을 검증합니다.
 *
 * @param {unknown} input - 클라이언트가 보낸 값 (cohort, kind, kindDetail)
 * @returns {KnouCampaignDoc} 검증된 홍보 묶음
 * @throws {Error} 기수가 정수가 아니거나, 종류가 목록에 없거나, 기타인데 설명이 없는 경우
 */
export function parseCampaignInput(input: unknown): KnouCampaignDoc {
  const record = asRecord(input);
  const cohort = Number(record.cohort);
  if (!Number.isInteger(cohort) || cohort < 1 || cohort > MAX_COHORT) {
    throw new Error(`기수는 1~${MAX_COHORT} 사이의 정수여야 합니다.`);
  }
  const kind = oneOf(record.kind, CAMPAIGN_KINDS, "홍보 종류");
  const kindDetail = kind === "기타" ? field(record, "kindDetail", 50, "홍보 종류 설명") : "";
  if (kind === "기타" && !kindDetail) throw new Error("기타 홍보는 무슨 홍보인지 적어 주세요.");
  return { cohort, kind, kindDetail };
}

/**
 * 확장이 목록에서 읽어 보낸 글 목록을 검증합니다.
 *
 * @param {unknown} input - 클라이언트가 보낸 값
 * @returns {KnouListedPost[]} 검증된 글 목록
 * @throws {Error} 배열이 아니거나, 글 번호·주소·날짜가 올바르지 않은 경우
 */
export function parseListedPosts(input: unknown): KnouListedPost[] {
  if (!Array.isArray(input) || input.length > 100) throw new Error("글 목록 형식이 올바르지 않습니다.");
  const posts: KnouListedPost[] = [];
  for (const item of input) {
    const record = asRecord(item);
    const href = optionalKnouUrl(record, "href", "게시글 링크");
    const number = knouArticleNo(href);
    if (number === null || number !== record.number) throw new Error("게시글 번호가 올바르지 않습니다.");
    const date = optionalDate(record, "date", "작성일");
    if (!date) continue;
    posts.push({ number, href, date, views: optionalCount(record.views, "조회수") });
  }
  return posts;
}

function documentIdField(record: Record<string, unknown>, key: string, label: string): string {
  const value = field(record, key, 200, label);
  if (!value || value.includes("/")) throw new Error(`${label}가 올바르지 않습니다.`);
  return value;
}

/**
 * 어드민·자동화가 보낸 게시 기록 입력값을 검증해 저장 형태로 바꿉니다.
 *
 * @param {unknown} input - 클라이언트가 보낸 값 (boardId, campaignId, round, postedAt, title, postUrl, count)
 * @returns {KnouPostingDoc} 검증된 게시 기록
 * @throws {Error} 회차·날짜·주소 형식이 올바르지 않은 경우
 */
export function parsePostingInput(input: unknown): KnouPostingDoc {
  const record = asRecord(input);
  const boardId = documentIdField(record, "boardId", "게시판 ID");
  const campaignId = documentIdField(record, "campaignId", "홍보 묶음 ID");
  const round = Number(record.round);
  if (!Number.isInteger(round) || round < 1 || round > MAX_ROUND) {
    throw new Error(`게시 회차는 1~${MAX_ROUND} 사이의 정수여야 합니다.`);
  }

  return {
    boardId,
    campaignId,
    round,
    postedAt: optionalDate(record, "postedAt", "게시일"),
    title: field(record, "title", 500, "게시글 제목"),
    postUrl: optionalKnouUrl(record, "postUrl", "게시글 링크"),
    count: optionalCount(record.count, "조회수"),
  };
}
