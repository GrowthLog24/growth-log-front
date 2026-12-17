/**
 * 2026 송년회 회고 — "30분 만에 끝내는 회고" 작성 가이드와 제출 규칙
 *
 * 회고 내용은 각자 HTML 파일로 만들어 올리고, 트리에는 키워드 3개를 함께 보여 줍니다.
 * 아래 단계는 작성 페이지(/reflection/write)에 "이런 방식은 어때요?" 제안으로만 보여 줍니다. 회고 형식은 자유입니다.
 */

/** 가이드 단계 하나 */
export interface RetroGuideStep {
  no: number;
  title: string;
  /** 권장 시간(분). 세 단계를 합치면 30분 */
  minutes: number;
  body: string;
  examples: readonly string[];
}

export const RETRO_GUIDE_STEPS: readonly RetroGuideStep[] = [
  {
    no: 1,
    title: "월별 장면 모으기",
    minutes: 10,
    body: "갤러리나 캘린더를 1월부터 12월까지 훑으면서 기억에 남는 사건·장소·감정을 한 줄씩 적어요. 모든 달을 채울 필요는 없어요.",
    examples: ["3월 · 그로스로그 5기 OT, 다들 낯가림", "7월 · 그로스톡 첫 발표, 손 떨림", "11월 · 이직 합격!"],
  },
  {
    no: 2,
    title: "올해의 키워드 3개",
    minutes: 5,
    body: "모은 장면을 보고 올해를 설명하는 단어 3개를 골라요. 일·관계·건강/개인 중 가장 크게 남은 축이 뭔지도 생각해 봐요. 키워드는 제출할 때 따로 적어요.",
    examples: ["#버티기", "#첫 배포", "#러닝"],
  },
  {
    no: 3,
    title: "KPT로 압축하기",
    minutes: 15,
    body: "Keep(계속 가져갈 습관이나 성과), Problem(에너지를 깎아먹거나 막혔던 지점), Try(내년에 딱 한 번만이라도 해볼 실험)로 정리해요.",
    examples: ["Keep · 매일 아침 30분 개발 일지", "Problem · 일정을 너무 많이 잡음", "Try · 분기에 한 번 발표해 보기"],
  },
];

/** 이름 최대 길이 */
export const RETRO_NAME_MAX_LENGTH = 20;

/** 키워드 수 */
export const RETRO_KEYWORD_COUNT = 3;

/** 키워드 하나 최대 길이 */
export const RETRO_KEYWORD_MAX_LENGTH = 15;

/** 키워드 입력칸 예시 */
export const RETRO_KEYWORD_EXAMPLES = ["버티기", "첫 배포", "러닝"] as const;

/**
 * HTML 파일 최대 크기 (바이트).
 * 본문은 Firestore 문서 여러 개로 나눠 저장하고, Vercel 요청 본문 한도(4.5MB) 안에 들어가도록 잡음
 */
export const RETRO_HTML_MAX_BYTES = 3.5 * 1024 * 1024;

/**
 * 본문 조각 하나의 최대 글자 수 (UTF-16 코드 단위).
 * 한 글자가 UTF-8로 최대 3바이트라서 900KB 안쪽 → Firestore 문서 한도(1MiB) 안에 들어감
 */
export const RETRO_HTML_CHUNK_CHARS = 300_000;
