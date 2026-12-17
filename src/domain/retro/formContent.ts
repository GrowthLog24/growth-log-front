/**
 * "폼으로 쓰기" 회고 내용
 *
 * HTML을 직접 만들지 않는 사람이 칸만 채우면, 브라우저가 이 내용을 회고 양식 HTML에 넣어
 * HTML 파일로 올린 것과 같은 모양으로 만듭니다.
 */

/** 가장 크게 남은 축 */
export const RETRO_AXES = ["일", "관계", "건강·개인"] as const;

export type RetroAxis = (typeof RETRO_AXES)[number];

/** 월별 장면 칸 수 */
export const RETRO_MONTH_COUNT = 12;

/** 칸별 최대 글자 수 */
export const RETRO_FORM_LIMITS = {
  oneLiner: 60,
  caption: 40,
  reason: 120,
  month: 100,
  kpt: 500,
  letter: 200,
} as const;

/** 월별 장면 한 칸 */
export interface RetroMonth {
  text: string;
  /** 줄인 사진 data URL */
  photo: string | null;
}

/** 폼으로 쓴 회고 내용 (키워드는 공통 칸에서 따로 받음) */
export interface RetroFormContent {
  oneLiner: string;
  coverPhoto: string | null;
  coverCaption: string;
  /** 키워드 3개 각각의 이유 */
  reasons: [string, string, string];
  axis: RetroAxis | null;
  months: RetroMonth[];
  keep: string;
  problem: string;
  try: string;
  letter: string;
}

/**
 * 빈 폼 내용을 만듭니다.
 *
 * @returns {RetroFormContent} 빈 내용
 */
export function emptyRetroFormContent(): RetroFormContent {
  const months: RetroMonth[] = [];
  for (let i = 0; i < RETRO_MONTH_COUNT; i++) {
    months.push({ text: "", photo: null });
  }
  return {
    oneLiner: "",
    coverPhoto: null,
    coverCaption: "",
    reasons: ["", "", ""],
    axis: null,
    months,
    keep: "",
    problem: "",
    try: "",
    letter: "",
  };
}

/**
 * 폼에 내용이 하나라도 있는지 확인합니다.
 * 회고 형식은 자유라서 모든 칸이 선택이고, 키워드 말고 아무것도 안 쓴 빈 회고만 막습니다.
 *
 * @param {RetroFormContent} content - 폼 내용
 * @returns {boolean} 글이나 사진이 한 칸이라도 있으면 true
 *
 * @example
 * hasRetroFormContent(emptyRetroFormContent()); // => false
 */
export function hasRetroFormContent(content: RetroFormContent): boolean {
  const texts = [content.oneLiner, ...content.reasons, content.keep, content.problem, content.try, content.letter];
  for (const text of texts) {
    if (text.trim()) return true;
  }
  if (content.coverPhoto) return true;
  for (const month of content.months) {
    if (month.text.trim() || month.photo) return true;
  }
  return false;
}

/**
 * 임시 저장용으로 사진을 뺀 내용을 만듭니다. (사진은 localStorage 용량을 넘기기 쉬움)
 *
 * @param {RetroFormContent} content - 폼 내용
 * @returns {RetroFormContent} 사진이 빠진 새 내용
 */
export function withoutPhotos(content: RetroFormContent): RetroFormContent {
  return {
    ...content,
    coverPhoto: null,
    months: content.months.map((m) => ({ text: m.text, photo: null })),
  };
}

/**
 * 임시 저장된 값을 폼 내용으로 되살립니다. 모양이 맞지 않는 칸은 빈 값으로 둡니다.
 *
 * @param {unknown} value - localStorage에서 읽은 값
 * @returns {RetroFormContent} 폼 내용
 */
export function restoreRetroFormContent(value: unknown): RetroFormContent {
  const base = emptyRetroFormContent();
  if (typeof value !== "object" || value === null) return base;
  const v = value as Record<string, unknown>;
  const str = (x: unknown) => (typeof x === "string" ? x : "");

  const reasons = Array.isArray(v.reasons) ? v.reasons : [];
  const months = Array.isArray(v.months) ? v.months : [];
  return {
    ...base,
    oneLiner: str(v.oneLiner),
    coverCaption: str(v.coverCaption),
    reasons: [str(reasons[0]), str(reasons[1]), str(reasons[2])],
    axis: RETRO_AXES.find((a) => a === v.axis) ?? null,
    months: base.months.map((m, i) => {
      const saved = months[i] as { text?: unknown } | undefined;
      return { text: str(saved?.text), photo: null };
    }),
    keep: str(v.keep),
    problem: str(v.problem),
    try: str(v.try),
    letter: str(v.letter),
  };
}
