import type { ChallengeData } from "../_shared/types";

/**
 * 폴리글랏 6기 · 주 3회 외국어 학습 챌린지 10주 최종 결산 데이터
 * 기간: 2026-09-21(월) ~ 11-29(일) (10주 완주).
 * 출처: Slack #05_02_클럽_polyglot (C08N0FKF3S8) 인증 전수 집계 (club-checkin-bot 규칙).
 *   - 사진 첨부 1장 이상 필수, 스레드 댓글·봇·시스템 메시지 제외
 *   - KST 04:00 컷오프(이전 게시는 전날 활동), 활동일 기준 하루 1회 상한
 *   - 본문 소급 날짜 우선 반영 (legacyBodyDates: true)
 *   - 소급 보정 2건 (정유성 9/26→9/25 W1, 10/9 00:11→10/5 W3) ·
 *     새벽 4시 컷오프 1건 (정유성 9/29 01:35→9/28 W2)
 */
export const polyglot: ChallengeData = {
  meta: {
    eyebrow: "Polyglot Challenge · Season 6 · Final",
    title: "주 3회 외국어 학습 챌린지 6기",
    titleAccent: "10주 최종 결산",
    meta: "10 WEEKS / 6 MEMBERS",
    totalWeeks: 10,
  },
  kpis: [
    {
      label: "Total Check-ins",
      value: "34",
      unit: "회",
      sub: "6명 10주 누적 인증",
      featured: true,
    },
    { label: "참가 인원", value: "6", unit: "명", sub: "인증 기록 1회 이상" },
    { label: "주차당 평균 인증", value: "3.4", unit: "회", sub: "10주 평균" },
    {
      label: "주 3회 달성 주차",
      value: "4",
      unit: "주",
      sub: "총 60주·인 중 달성",
    },
  ],
  weekStats: [
    { week: 1, total: 11, success: 2, fail: 4 },
    { week: 2, total: 9, success: 2, fail: 4 },
    { week: 3, total: 3, success: 0, fail: 6 },
    { week: 4, total: 2, success: 0, fail: 6 },
    { week: 5, total: 3, success: 0, fail: 6 },
    { week: 6, total: 0, success: 0, fail: 6 },
    { week: 7, total: 2, success: 0, fail: 6 },
    { week: 8, total: 3, success: 0, fail: 6 },
    { week: 9, total: 0, success: 0, fail: 6 },
    { week: 10, total: 1, success: 0, fail: 6 },
  ],
  members: [
    { name: "정지은", weekly: [3, 3, 1, 0, 0, 0, 1, 1, 0, 0], total: 9, success: 2 },
    { name: "부혜선", weekly: [3, 1, 0, 2, 1, 0, 0, 0, 0, 0], total: 7, success: 1 },
    { name: "정유성", weekly: [2, 3, 1, 0, 1, 0, 0, 0, 0, 0], total: 7, success: 1 },
    { name: "김태홍", weekly: [1, 0, 0, 0, 1, 0, 1, 1, 0, 1], total: 5, success: 0 },
    { name: "황대웅", weekly: [1, 1, 1, 0, 0, 0, 0, 1, 0, 0], total: 4, success: 0 },
    { name: "엄수현", weekly: [1, 1, 0, 0, 0, 0, 0, 0, 0, 0], total: 2, success: 0 },
  ],
  footer: {
    lead: "주 3회 외국어 학습 챌린지 6기",
    highlight: "10주간 총 34회 인증 완료",
    tail: "10주간 수고하셨습니다 📚",
  },
};
