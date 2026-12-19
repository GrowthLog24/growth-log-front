/** 표 수 */
export interface BalanceCounts {
  A: number;
  B: number;
}

/** 폰·발표 화면이 받는 현재 상태 (/api/balance) */
export interface BalancePublicState {
  /** 지금 질문 번호 (0부터) */
  index: number;
  /** 판 번호. 전체 초기화할 때마다 1씩 올라가고, 표는 판별로 따로 셉니다 */
  round: number;
  /** 질문 개수 */
  count: number;
  /** 투표를 받는 중인지 */
  accepting: boolean;
  /** 지금 질문 (ID는 내려보내지 않음) */
  question: { title: string; a: string; b: string } | null;
  /** 지금 질문의 표 수 */
  counts: BalanceCounts;
}
