import type { ChallengeData } from "../_shared/types";

/**
 * 어반핏 6기 · 주 3회 운동 챌린지 10주 최종 결산 데이터
 * 기간: 2026-09-21(월) ~ 11-29(일) (10주 완주).
 * 출처: Slack #05_01_클럽_urban-fit (C08N89S7PRP) 인증 전수 집계 (club-checkin-bot 규칙).
 *   - 사진 첨부 1장 이상 필수, 스레드 댓글·봇·시스템 메시지 제외
 *   - KST 04:00 컷오프(이전 게시는 전날 활동), 활동일 기준 하루 1회 상한
 *   - 본문 소급 날짜 우선 반영 (legacyBodyDates: true)
 *   - 소급 보정 14건 (이준혁 11건 — 11/4 W7 게시 3건(10/27~29) W6 이동 포함,
 *     부혜선 10/3→10/2, 김태홍 10/30→10/27, 박예승 10/18 "어제"→10/17)
 */
export const urbanfit: ChallengeData = {
  meta: {
    eyebrow: "Urbanfit Challenge · Season 6 · Final",
    title: "주 3회 운동 챌린지 6기",
    titleAccent: "10주 최종 결산",
    meta: "10 WEEKS / 5 MEMBERS",
    totalWeeks: 10,
  },
  kpis: [
    {
      label: "Total Check-ins",
      value: "64",
      unit: "회",
      sub: "5명 10주 누적 인증",
      featured: true,
    },
    { label: "참가 인원", value: "5", unit: "명", sub: "인증 기록 1회 이상" },
    { label: "주차당 평균 인증", value: "6.4", unit: "회", sub: "10주 평균" },
    {
      label: "최다 달성(주 3회)",
      value: "6",
      unit: "주",
      sub: "이준혁 (W1~W6 연속)",
    },
  ],
  weekStats: [
    { week: 1, total: 19, success: 4, fail: 1 },
    { week: 2, total: 13, success: 3, fail: 2 },
    { week: 3, total: 8, success: 1, fail: 4 },
    { week: 4, total: 7, success: 1, fail: 4 },
    { week: 5, total: 7, success: 1, fail: 4 },
    { week: 6, total: 5, success: 1, fail: 4 },
    { week: 7, total: 1, success: 0, fail: 5 },
    { week: 8, total: 0, success: 0, fail: 5 },
    { week: 9, total: 3, success: 1, fail: 4 },
    { week: 10, total: 1, success: 0, fail: 5 },
  ],
  members: [
    { name: "이준혁", weekly: [7, 5, 3, 3, 3, 3, 0, 0, 0, 0], total: 24, success: 6 },
    { name: "부혜선", weekly: [4, 3, 0, 1, 2, 0, 0, 0, 3, 1], total: 14, success: 3 },
    { name: "박창현", weekly: [3, 3, 1, 1, 0, 0, 0, 0, 0, 0], total: 8, success: 2 },
    { name: "김태홍", weekly: [4, 2, 2, 1, 2, 2, 1, 0, 0, 0], total: 14, success: 1 },
    { name: "박예승", weekly: [1, 0, 2, 1, 0, 0, 0, 0, 0, 0], total: 4, success: 0 },
  ],
  honors: [
    {
      rank: "★ MVP · 최다 달성 · 최다 인증",
      name: "이준혁",
      big: "6/10",
      detail: "총 24회 · W1~W6 연속 달성",
      gold: true,
    },
    {
      rank: "★ 꾸준상 · 3주 달성",
      name: "부혜선",
      big: "3/10",
      detail: "총 14회 · 마지막 주까지 참여",
    },
    {
      rank: "★ 참여상 · 2주 달성",
      name: "박창현",
      big: "2/10",
      detail: "총 8회 · W1~W2 달성",
    },
  ],
  footer: {
    lead: "주 3회 운동 챌린지 6기",
    highlight: "10주간 총 64회 인증 완료",
    tail: "10주간 수고하셨습니다 💪",
  },
};
