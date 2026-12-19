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
  /** 마지막으로 시작한 토론 단계 번호 (0부터, 시작 전이면 -1) */
  stage: number;
  /** 그 단계가 끝나는 시각 (epoch ms). 시작 전이면 null */
  endsAt: number | null;
  /** 단계별 시간 (초, BALANCE_STAGES 순서) */
  stageSecs: number[];
  /** 응답을 만든 서버 시각 (epoch ms). 기기 시계가 달라도 남은 시간을 맞게 보여 주려고 씁니다 */
  serverNow: number;
}
