/**
 * 회고 제출 검증과 트리 번호 매기기
 *
 * 공개 API(`/api/reflection`)로 들어온 요청 본문을 저장 가능한 형태로 검증합니다.
 * 이름은 운영진 확인용으로만 저장하고, 트리 화면에는 내려보내지 않습니다.
 */

import { RETRO_HTML_MAX_BYTES, RETRO_KEYWORD_COUNT, RETRO_KEYWORD_MAX_LENGTH, RETRO_NAME_MAX_LENGTH } from "./questions";
import { isOrnamentKind, type OrnamentKind } from "./ornaments";

/** 검증을 통과한 회고 입력 */
export interface RetroInput {
  /** 작성자 이름 (앞뒤 공백 제거, 연속 공백은 하나로) */
  name: string;
  /** 회고 HTML 문서 전체 */
  html: string;
  /** 올해의 키워드 3개 */
  keywords: string[];
  ornament: OrnamentKind | null;
}

/** 회고 입력 검증 결과 */
export type RetroParseResult = { ok: true; value: RetroInput } | { ok: false; error: string };

function fail(error: string): RetroParseResult {
  return { ok: false, error };
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * 글자열의 UTF-8 바이트 수를 셉니다.
 *
 * @param {string} text - 셀 글
 * @returns {number} 바이트 수
 */
export function utf8ByteLength(text: string): number {
  return new TextEncoder().encode(text).length;
}

/**
 * 바이트 수를 읽기 쉬운 크기로 바꿉니다. (1MB 이상은 소수 첫째 자리 MB, 그 아래는 올림 KB)
 *
 * @param {number} bytes - 바이트 수
 * @returns {string} 예) "3.5MB", "120KB"
 */
export function formatBytes(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1)}MB`;
  return `${Math.ceil(bytes / 1024)}KB`;
}

/**
 * 긴 글을 정해진 길이 이하의 조각으로 나눕니다. 이모지 같은 서로게이트 쌍은 쪼개지 않습니다.
 *
 * @param {string} text - 나눌 글
 * @param {number} size - 조각 하나의 최대 길이 (UTF-16 코드 단위, 2 이상)
 * @returns {string[]} 조각 (빈 글이면 빈 배열)
 * @throws {Error} size가 2보다 작은 경우
 *
 * @example
 * splitIntoChunks("abcde", 2); // => ["ab", "cd", "e"]
 */
export function splitIntoChunks(text: string, size: number): string[] {
  if (size < 2) {
    throw new Error("size must be at least 2");
  }
  const chunks: string[] = [];
  let start = 0;
  while (start < text.length) {
    let end = Math.min(start + size, text.length);
    const last = text.charCodeAt(end - 1);
    if (end < text.length && last >= 0xd800 && last <= 0xdbff) end -= 1;
    chunks.push(text.slice(start, end));
    start = end;
  }
  return chunks;
}

/**
 * 같은 사람의 재제출인지 비교할 때 쓰는 이름 키를 만듭니다.
 * 공백을 모두 지우고 소문자로 바꿉니다. ("김 그로" = "김그로", "Grow" = "grow")
 *
 * @param {string} name - 이름
 * @returns {string} 비교용 키
 *
 * @example
 * retroNameKey(" 김 그로 "); // => "김그로"
 */
export function retroNameKey(name: string): string {
  return name.replace(/\s+/g, "").toLowerCase();
}

/**
 * 요청 본문을 회고 입력으로 검증·정규화합니다.
 *
 * - name: 앞뒤 공백을 지운 1~RETRO_NAME_MAX_LENGTH자
 * - html: 비어 있지 않고, `<`로 시작하는 태그가 있으며, RETRO_HTML_MAX_BYTES 이하
 * - keywords: 앞뒤 공백을 지운 문자열 정확히 RETRO_KEYWORD_COUNT개, 각각 RETRO_KEYWORD_MAX_LENGTH자 이하.
 *   앞에 붙인 `#`은 지웁니다.
 * - ornament: 오너먼트 모양 또는 null/없음
 *
 * @param {unknown} body - 요청 본문
 * @returns {RetroParseResult} 검증 결과 (실패 시 사용자에게 보여줄 메시지)
 */
export function parseRetroInput(body: unknown): RetroParseResult {
  if (!isPlainObject(body)) {
    return fail("회고 내용이 비어 있어요.");
  }

  if (typeof body.name !== "string" || !body.name.trim()) {
    return fail("이름을 적어 주세요.");
  }
  const name = body.name.trim().replace(/\s+/g, " ");
  if (name.length > RETRO_NAME_MAX_LENGTH) {
    return fail(`이름은 ${RETRO_NAME_MAX_LENGTH}자까지 쓸 수 있어요.`);
  }

  const { html } = body;
  if (typeof html !== "string" || !html.trim()) {
    return fail("회고 HTML 파일을 올려 주세요.");
  }
  if (!/<[a-z!][\s\S]*>/i.test(html)) {
    return fail("HTML 파일이 아닌 것 같아요. .html 파일을 올려 주세요.");
  }
  if (utf8ByteLength(html) > RETRO_HTML_MAX_BYTES) {
    return fail(`HTML 파일은 ${formatBytes(RETRO_HTML_MAX_BYTES)}까지 올릴 수 있어요. 사진을 몇 장 빼 주세요.`);
  }

  if (!Array.isArray(body.keywords) || body.keywords.length !== RETRO_KEYWORD_COUNT) {
    return fail(`올해의 키워드 ${RETRO_KEYWORD_COUNT}개를 적어 주세요.`);
  }
  const keywords: string[] = [];
  for (const value of body.keywords) {
    if (typeof value !== "string") {
      return fail(`올해의 키워드 ${RETRO_KEYWORD_COUNT}개를 모두 적어 주세요.`);
    }
    const text = value.trim().replace(/^#+\s*/, "");
    if (!text) {
      return fail(`올해의 키워드 ${RETRO_KEYWORD_COUNT}개를 모두 적어 주세요.`);
    }
    if (text.length > RETRO_KEYWORD_MAX_LENGTH) {
      return fail(`키워드는 ${RETRO_KEYWORD_MAX_LENGTH}자까지 쓸 수 있어요.`);
    }
    keywords.push(text);
  }

  const ornament = body.ornament ?? null;
  if (ornament !== null && !isOrnamentKind(ornament)) {
    return fail("오너먼트 모양이 올바르지 않아요.");
  }

  return { ok: true, value: { name, html, keywords, ornament } };
}

/** 번호를 매길 저장된 회고 */
export interface ShuffledRetro {
  id: string;
  /** 제출할 때 정한 0 이상 1 미만의 난수. 이 순서로 번호를 매겨 제출 순서가 드러나지 않게 합니다. */
  shuffleKey: number;
}

/**
 * 회고에 트리 번호(1부터)를 매깁니다. 원본 배열은 바꾸지 않습니다.
 *
 * 제출 순서가 아니라 shuffleKey 순서로 매기므로, 번호로 작성자를 짐작할 수 없습니다.
 * shuffleKey가 같으면 id 순서로 정합니다.
 *
 * @template T - 회고 타입
 * @param {readonly T[]} retros - 저장된 회고
 * @returns {Array<T & { no: number }>} 번호가 붙은 회고 (번호 순)
 */
export function numberRetros<T extends ShuffledRetro>(retros: readonly T[]): Array<T & { no: number }> {
  const sorted = [...retros].sort((a, b) => a.shuffleKey - b.shuffleKey || a.id.localeCompare(b.id));
  const result: Array<T & { no: number }> = [];
  for (let i = 0; i < sorted.length; i++) {
    result.push({ ...sorted[i], no: i + 1 });
  }
  return result;
}

/** 트리 자리를 정할 회고 */
export interface SlottedRetro {
  id: string;
  /** 처음 제출한 시각 (ISO). 다시 내도 바뀌지 않습니다 */
  submittedAt: string | null;
}

/**
 * 회고마다 트리 자리 번호(0부터)를 정합니다. 처음 제출한 순서대로 자리를 줍니다.
 *
 * 새 회고는 항상 뒤 자리에 붙으므로, 회고가 새로 들어와도 이미 달린 오너먼트는 움직이지 않습니다.
 * 숨긴 회고도 넣어서 계산하면, 숨겼을 때 그 자리만 비고 다른 오너먼트는 그대로입니다.
 * 제출 시각이 없으면 맨 뒤, 같으면 id 순서로 정합니다.
 *
 * @template T - 회고 타입
 * @param {readonly T[]} retros - 저장된 회고 (숨긴 회고 포함)
 * @returns {Map<string, number>} 회고 id → 자리 번호
 */
export function assignTreeSlots<T extends SlottedRetro>(retros: readonly T[]): Map<string, number> {
  const time = (r: SlottedRetro) => (r.submittedAt ? Date.parse(r.submittedAt) : Number.POSITIVE_INFINITY);
  const sorted = [...retros].sort((a, b) => {
    const diff = time(a) - time(b);
    if (diff !== 0 && !Number.isNaN(diff)) return diff;
    return a.id.localeCompare(b.id);
  });
  const slots = new Map<string, number>();
  for (let i = 0; i < sorted.length; i++) {
    slots.set(sorted[i].id, i);
  }
  return slots;
}

/**
 * 제출 코드가 맞는지 확인합니다. 서버에 코드가 설정되지 않았으면 제출을 받지 않습니다.
 *
 * @param {unknown} given - 사용자가 입력한 코드
 * @param {string | undefined} expected - 서버 환경변수의 코드
 * @returns {boolean} 맞으면 true
 */
export function isValidSubmitCode(given: unknown, expected: string | undefined): boolean {
  if (!expected) return false;
  return typeof given === "string" && given.trim().toLowerCase() === expected.trim().toLowerCase();
}

/**
 * 회고 HTML을 따로 열 때 붙이는 응답 헤더.
 *
 * CSP sandbox로 문서를 고유 출처(opaque origin)에 가둬서, 주소를 새 창에서 바로 열어도
 * 회고 안 스크립트가 사이트 쿠키·로그인·다른 페이지에 손대지 못하게 합니다.
 *
 * @returns {Record<string, string>} 헤더
 */
export function retroHtmlHeaders(): Record<string, string> {
  return {
    "Content-Type": "text/html; charset=utf-8",
    "Content-Security-Policy": "sandbox allow-scripts allow-popups allow-popups-to-escape-sandbox; frame-ancestors 'self'",
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "no-referrer",
    "X-Robots-Tag": "noindex",
    "Cache-Control": "private, no-store",
  };
}

/** 개인 다운로드 링크 토큰 길이 (base64url 24바이트) */
export const RETRO_DOWNLOAD_TOKEN_LENGTH = 32;

/**
 * 개인 다운로드 링크 토큰 모양이 맞는지 확인합니다.
 *
 * @param {unknown} value - 주소에서 읽은 토큰
 * @returns {boolean} base64url 32자면 true
 */
export function isValidDownloadToken(value: unknown): value is string {
  return typeof value === "string" && new RegExp(`^[A-Za-z0-9_-]{${RETRO_DOWNLOAD_TOKEN_LENGTH}}$`).test(value);
}

/**
 * 내려받을 회고 파일 이름을 만듭니다. 파일 이름에 못 쓰는 글자는 빼고, 이름이 비면 "회고"만 씁니다.
 *
 * @param {string} name - 제출할 때 쓴 이름
 * @returns {string} 예) "2026-회고-김그로.html"
 */
export function retroDownloadFileName(name: string): string {
  const safe = name.replace(/[\\/:*?"<>|\u0000-\u001f]/g, "").replace(/\s+/g, " ").trim().slice(0, RETRO_NAME_MAX_LENGTH);
  return safe ? `2026-회고-${safe}.html` : "2026-회고.html";
}

/**
 * 회고 파일을 내려받게 하는 응답 헤더. 원문 헤더(CSP sandbox 등)에 첨부 파일 표시를 더합니다.
 * 한글 파일 이름은 filename*(RFC 5987)로, 옛 브라우저용 filename은 ASCII로 둡니다.
 *
 * @param {string} name - 제출할 때 쓴 이름
 * @returns {Record<string, string>} 응답 헤더
 */
export function retroDownloadHeaders(name: string): Record<string, string> {
  const fileName = retroDownloadFileName(name);
  return {
    ...retroHtmlHeaders(),
    "Content-Disposition": `attachment; filename="growthlog-retro-2026.html"; filename*=UTF-8''${encodeURIComponent(fileName)}`,
  };
}
