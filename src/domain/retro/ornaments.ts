/**
 * 회고 트리 오너먼트 모양
 *
 * 작성자가 직접 고르거나, 고르지 않으면 번호에 따라 정해집니다.
 */

export const ORNAMENT_KINDS = ["ball", "gift", "heart", "ginger", "star", "candy", "bell", "gem"] as const;

export type OrnamentKind = (typeof ORNAMENT_KINDS)[number];

/** 오너먼트 이름 (작성 화면 표시용) */
export const ORNAMENT_LABELS: Record<OrnamentKind, string> = {
  ball: "방울",
  gift: "선물상자",
  heart: "하트",
  ginger: "진저맨",
  star: "별",
  candy: "지팡이사탕",
  bell: "종",
  gem: "보석",
};

const KIND_CYCLE: readonly OrnamentKind[] = [
  "ball", "gift", "heart", "ginger", "star", "candy", "bell", "ball", "gem", "gift", "star", "ginger",
];

/**
 * 값이 오너먼트 모양인지 확인합니다.
 *
 * @param {unknown} value - 확인할 값
 * @returns {boolean} 오너먼트 모양이면 true
 */
export function isOrnamentKind(value: unknown): value is OrnamentKind {
  return typeof value === "string" && (ORNAMENT_KINDS as readonly string[]).includes(value);
}

/**
 * 모양을 고르지 않은 회고에 순서대로 모양을 정해 줍니다.
 *
 * @param {number} index - 트리에서의 순서 (0부터)
 * @returns {OrnamentKind} 오너먼트 모양
 */
export function defaultOrnamentKind(index: number): OrnamentKind {
  return KIND_CYCLE[(index * 7 + Math.floor(index / 12)) % KIND_CYCLE.length];
}
