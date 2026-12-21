/**
 * 홈 팝업 규칙
 *
 * 홈페이지에 띄우는 안내 팝업(예: 기수 모집) 하나를 다룹니다.
 * - 어드민 저장값 검증 (Server Action에서 사용)
 * - "오늘 하루 보지 않기" 판정 (홈 화면에서 사용)
 */

/** 제목 최대 길이 */
export const HOME_POPUP_TITLE_MAX_LENGTH = 60;

/** 본문 최대 길이 */
export const HOME_POPUP_BODY_MAX_LENGTH = 500;

/** 버튼 문구 최대 길이 */
export const HOME_POPUP_BUTTON_TEXT_MAX_LENGTH = 30;

/** 버튼 링크 최대 길이 */
export const HOME_POPUP_BUTTON_LINK_MAX_LENGTH = 500;

/**
 * 홈 팝업 입력값 (어드민에서 저장하는 값)
 */
export interface HomePopupInput {
  /** 홈에 팝업을 띄울지 여부 */
  enabled: boolean;
  /** 제목 */
  title: string;
  /** 본문 (줄바꿈 그대로 표시) */
  body: string;
  /** 버튼 문구 (비우면 버튼 없음) */
  buttonText: string;
  /** 버튼 링크 — 사이트 안 경로(/recruit) 또는 http(s) 주소 */
  buttonLink: string;
}

/**
 * 홈 팝업 입력 검증 결과
 */
export type HomePopupParseResult =
  | { ok: true; value: HomePopupInput }
  | { ok: false; error: string };

/** 입력이 없을 때 쓰는 기본값 (꺼짐) */
export const EMPTY_HOME_POPUP: HomePopupInput = {
  enabled: false,
  title: "",
  body: "",
  buttonText: "",
  buttonLink: "",
};

function fail(error: string): HomePopupParseResult {
  return { ok: false, error };
}

function readString(value: unknown): string | null {
  if (value === undefined || value === null) return "";
  if (typeof value !== "string") return null;
  return value.trim();
}

/**
 * 버튼 링크가 허용된 형식인지 확인합니다.
 *
 * 사이트 안 경로(`/`로 시작)와 http(s) 주소만 허용합니다.
 * 브라우저가 외부 주소로 해석하는 `//`와 역슬래시(`/\evil.com`)가 든 경로는 막습니다.
 *
 * @param {string} link - 검사할 링크
 * @returns {boolean} 허용되면 true
 *
 * @example
 * isAllowedPopupLink("/recruit"); // => true
 * isAllowedPopupLink("https://forms.gle/abc"); // => true
 * isAllowedPopupLink("javascript:alert(1)"); // => false
 */
export function isAllowedPopupLink(link: string): boolean {
  if (link.startsWith("/")) {
    return !link.startsWith("//") && !link.includes("\\");
  }
  try {
    const url = new URL(link);
    return url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return false;
  }
}

/**
 * 버튼 링크가 외부 주소인지 확인합니다 (새 탭으로 열지 판단).
 *
 * @param {string} link - 버튼 링크
 * @returns {boolean} http(s) 주소면 true
 */
export function isExternalPopupLink(link: string): boolean {
  return /^https?:\/\//i.test(link);
}

/**
 * 어드민이 보낸 값을 홈 팝업 입력으로 검증·정규화합니다.
 *
 * - 모든 문자열은 앞뒤 공백을 제거하고 길이 상한을 확인합니다.
 * - 켜져 있으면 제목이 있어야 합니다.
 * - 버튼 문구와 링크는 둘 다 채우거나 둘 다 비워야 합니다.
 * - 링크는 사이트 안 경로 또는 http(s) 주소만 허용합니다.
 *
 * @param {unknown} data - 검사할 값
 * @returns {HomePopupParseResult} 검증 결과 (실패 시 사용자에게 보여 줄 메시지)
 *
 * @example
 * parseHomePopupInput({ enabled: true, title: " 7기 모집 ", body: "", buttonText: "", buttonLink: "" });
 * // => { ok: true, value: { enabled: true, title: "7기 모집", body: "", buttonText: "", buttonLink: "" } }
 */
export function parseHomePopupInput(data: unknown): HomePopupParseResult {
  if (typeof data !== "object" || data === null || Array.isArray(data)) {
    return fail("저장할 데이터 형식이 올바르지 않습니다.");
  }
  const raw = data as Record<string, unknown>;

  if (typeof raw.enabled !== "boolean") {
    return fail("팝업 표시 여부가 올바르지 않습니다.");
  }

  const title = readString(raw.title);
  const body = readString(raw.body);
  const buttonText = readString(raw.buttonText);
  const buttonLink = readString(raw.buttonLink);
  if (title === null || body === null || buttonText === null || buttonLink === null) {
    return fail("입력값 형식이 올바르지 않습니다.");
  }

  if (title.length > HOME_POPUP_TITLE_MAX_LENGTH) {
    return fail(`제목은 ${HOME_POPUP_TITLE_MAX_LENGTH}자 이하로 입력해 주세요.`);
  }
  if (body.length > HOME_POPUP_BODY_MAX_LENGTH) {
    return fail(`본문은 ${HOME_POPUP_BODY_MAX_LENGTH}자 이하로 입력해 주세요.`);
  }
  if (buttonText.length > HOME_POPUP_BUTTON_TEXT_MAX_LENGTH) {
    return fail(`버튼 문구는 ${HOME_POPUP_BUTTON_TEXT_MAX_LENGTH}자 이하로 입력해 주세요.`);
  }
  if (buttonLink.length > HOME_POPUP_BUTTON_LINK_MAX_LENGTH) {
    return fail(`버튼 링크는 ${HOME_POPUP_BUTTON_LINK_MAX_LENGTH}자 이하로 입력해 주세요.`);
  }

  if (raw.enabled && title.length === 0) {
    return fail("팝업을 켜려면 제목을 입력해 주세요.");
  }
  if ((buttonText.length === 0) !== (buttonLink.length === 0)) {
    return fail("버튼 문구와 링크는 함께 입력하거나 함께 비워 주세요.");
  }
  if (buttonLink.length > 0 && !isAllowedPopupLink(buttonLink)) {
    return fail("버튼 링크는 /로 시작하는 경로나 https:// 주소로 입력해 주세요.");
  }

  return {
    ok: true,
    value: { enabled: raw.enabled, title, body, buttonText, buttonLink },
  };
}

/**
 * "오늘 하루 보지 않기"를 눌렀을 때 숨길 시각(다음 날 0시, 브라우저 시간대 기준)을 구합니다.
 *
 * @param {Date} now - 현재 시각
 * @returns {number} 숨김이 풀리는 시각 (epoch ms)
 *
 * @example
 * getHideUntil(new Date(2026, 11, 21, 15, 30)); // => new Date(2026, 11, 22, 0, 0).getTime()
 */
export function getHideUntil(now: Date): number {
  const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  return next.getTime();
}

/**
 * 브라우저에 저장된 숨김 시각을 보고 지금 팝업을 숨겨야 하는지 판단합니다.
 *
 * @param {string | null} storedValue - 저장된 숨김 시각 (epoch ms 문자열, 없으면 null)
 * @param {Date} now - 현재 시각
 * @returns {boolean} 아직 숨김 기간이면 true
 *
 * @example
 * isPopupHidden(String(getHideUntil(new Date(2026, 11, 21))), new Date(2026, 11, 21, 23)); // => true
 * isPopupHidden(null, new Date()); // => false
 */
export function isPopupHidden(storedValue: string | null, now: Date): boolean {
  if (!storedValue) return false;
  const hideUntil = Number(storedValue);
  if (!Number.isFinite(hideUntil)) return false;
  return now.getTime() < hideUntil;
}

/**
 * 저장된 팝업 설정을 홈에 띄울 수 있는지 판단합니다.
 *
 * @param {HomePopupInput | null} popup - 저장된 설정 (없으면 null)
 * @returns {boolean} 켜져 있고 제목이 있으면 true
 */
export function canShowHomePopup(popup: HomePopupInput | null): popup is HomePopupInput {
  return popup !== null && popup.enabled && popup.title.trim().length > 0;
}
