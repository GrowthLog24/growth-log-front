/** 밸런스게임 질문 하나 */
export interface BalanceQuestion {
  /** 질문 ID. 순서가 바뀌었는지 비교할 때 씁니다 */
  id: string;
  /** 질문 (화면 위에 크게) */
  title: string;
  /** 왼쪽 선택지 */
  a: string;
  /** 오른쪽 선택지 */
  b: string;
}

/** 질문 글자 수 한도 */
export const BALANCE_TITLE_MAX_LENGTH = 60;
/** 선택지 글자 수 한도 */
export const BALANCE_CHOICE_MAX_LENGTH = 40;
/** 질문 개수 한도 */
export const BALANCE_QUESTION_MAX_COUNT = 50;

/**
 * 기본 질문 (송년회 개발 상황 밸런스게임)
 *
 * 어드민(/admin/balance)에서 질문을 저장한 적이 없으면 이 목록을 씁니다.
 */
export const DEFAULT_BALANCE_QUESTIONS: readonly BalanceQuestion[] = [
  { id: "q1", title: "금요일 오후 6시, 배포 버튼 앞", a: "지금 배포하고 주말 마음 편히", b: "월요일 아침에 배포" },
  { id: "q2", title: "물려받을 코드를 고른다면", a: "주석 하나 없는 깔끔한 코드", b: "주석은 많은데 다 틀린 코드" },
  { id: "q3", title: "버그를 잡았다", a: "원인은 모르는데 고쳐짐", b: "원인은 알았는데 못 고침" },
  { id: "q4", title: "코드리뷰를 받는다면", a: "코멘트 100개 달린 PR", b: "아무 말 없이 Approve" },
  { id: "q5", title: "평생 하나만 써야 한다면", a: "다크 모드", b: "라이트 모드" },
  { id: "q6", title: "커밋 메시지", a: "평생 \"fix\"만 쓰기", b: "매번 300자 이상 쓰기" },
  { id: "q7", title: "에러가 터졌다", a: "에러 로그 10,000줄", b: "에러 로그 0줄 (그냥 안 됨)" },
  { id: "q8", title: "팀 프로젝트", a: "나 빼고 다 천재", b: "나 혼자 다 하는 팀" },
  { id: "q9", title: "머지 충돌이 났다", a: "파일 1개에 충돌 100곳", b: "파일 100개에 충돌 1곳씩" },
  { id: "q10", title: "들으면 더 무서운 말", a: "\"제 컴에선 되는데요\"", b: "\"잠깐 화면 공유 해주실래요?\"" },
  { id: "q11", title: "사이드 프로젝트", a: "기획만 10개", b: "배포했는데 사용자 0명" },
  { id: "q12", title: "새해 소원", a: "버그 없는 1년", b: "야근 없는 1년" },
];
