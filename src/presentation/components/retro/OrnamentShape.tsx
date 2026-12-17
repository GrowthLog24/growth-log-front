import type { OrnamentKind } from "@/domain/retro/ornaments";

/** 송년회 슬라이드 팔레트: 금 · 빨강 · 크림 · 연금 · 버건디 */
const PALETTE = ["#E3C27A", "#B23A48", "#FFFBEF", "#F3DFA8", "#8E2A36"] as const;
const RIBBON: Record<string, string> = {
  "#E3C27A": "#B23A48",
  "#B23A48": "#E3C27A",
  "#FFFBEF": "#B23A48",
  "#F3DFA8": "#1F4A30",
  "#8E2A36": "#E3C27A",
};
const RED = "#B23A48";
const GINGER = "#B5652B";

/**
 * 순서에 따라 오너먼트 색을 정합니다.
 *
 * @param {number} index - 트리에서의 순서 (0부터)
 * @returns {string} 기본 색 (hex)
 */
export function ornamentBaseColor(index: number): string {
  return PALETTE[(index * 3 + Math.floor(index / 5)) % PALETTE.length];
}

/**
 * 카드 점 등에 쓸 오너먼트 대표 색을 구합니다.
 *
 * @param {OrnamentKind} kind - 모양
 * @param {string} base - 기본 색
 * @returns {string} 대표 색
 */
export function ornamentDisplayColor(kind: OrnamentKind, base: string): string {
  if (kind === "ginger") return GINGER;
  if (kind === "candy") return RED;
  return base;
}

interface OrnamentShapeProps {
  kind: OrnamentKind;
  color: string;
}

/**
 * 오너먼트 그림 (장식용, 스크린리더에서 숨김)
 */
export function OrnamentShape({ kind, color: c }: OrnamentShapeProps) {
  const ribbon = RIBBON[c] ?? RED;
  switch (kind) {
    case "ball":
      return (
        <svg width="46" height="46" viewBox="0 0 46 46" aria-hidden="true">
          <circle cx="23" cy="23" r="22" fill={c} />
          <path d="M42 30 A22 22 0 0 1 9 39" fill="none" stroke="#000" strokeOpacity=".12" strokeWidth="6" />
          <circle cx="15" cy="14" r="4" fill="#fff" opacity=".8" />
        </svg>
      );
    case "heart":
      return (
        <svg width="44" height="40" viewBox="0 0 44 40" aria-hidden="true">
          <path d="M22 38 C8 28 2 20 2 12 C2 6 7 2 12.5 2 C16.5 2 20 4.5 22 8 C24 4.5 27.5 2 31.5 2 C37 2 42 6 42 12 C42 20 36 28 22 38 Z" fill={c} />
          <circle cx="12" cy="11" r="3.2" fill="#fff" opacity=".75" />
        </svg>
      );
    case "gem":
      return (
        <svg width="44" height="44" viewBox="0 0 44 44" aria-hidden="true">
          <rect x="9" y="9" width="26" height="26" rx="7" transform="rotate(45 22 22)" fill={c} />
          <circle cx="17" cy="15" r="2.6" fill="#fff" opacity=".7" />
        </svg>
      );
    case "star":
      return (
        <svg width="46" height="46" viewBox="0 0 46 46" aria-hidden="true">
          <path d="M23 3 L28.6 15.3 L42 16.8 L32 25.9 L34.8 39.2 L23 32.5 L11.2 39.2 L14 25.9 L4 16.8 L17.4 15.3 Z" fill={c} stroke={c} strokeWidth="5" strokeLinejoin="round" />
          <circle cx="18" cy="16" r="2.6" fill="#fff" opacity=".7" />
        </svg>
      );
    case "gift":
      return (
        <svg width="46" height="46" viewBox="0 0 46 46" aria-hidden="true">
          <path d="M23 13 Q12 0 9 8 Q11 14 23 13 Z M23 13 Q34 0 37 8 Q35 14 23 13 Z" fill={ribbon} />
          <rect x="6" y="20" width="34" height="24" rx="5" fill={c} />
          <rect x="3" y="13" width="40" height="10" rx="4" fill={c} />
          <rect x="20" y="13" width="6" height="31" fill={ribbon} />
          <rect x="6" y="23" width="34" height="2.5" fill="#000" opacity=".12" />
        </svg>
      );
    case "ginger":
      return (
        <svg width="46" height="50" viewBox="0 0 46 50" aria-hidden="true">
          {/* 팔·다리는 둥근 끝 굵은 선, 몸통은 타원으로 그려 이음새 없이 매끈한 실루엣 */}
          <g stroke={GINGER} strokeWidth="9" strokeLinecap="round" fill="none">
            <path d="M8.5 24 Q23 20.5 37.5 24" />
            <path d="M19 33 L14.5 44.5" />
            <path d="M27 33 L31.5 44.5" />
          </g>
          <ellipse cx="23" cy="28" rx="9.5" ry="10" fill={GINGER} />
          <circle cx="23" cy="10.5" r="8.5" fill={GINGER} />
          <circle cx="20" cy="9.5" r="1.4" fill="#FFFBEF" />
          <circle cx="26" cy="9.5" r="1.4" fill="#FFFBEF" />
          <path d="M20 13.2 Q23 15.6 26 13.2" fill="none" stroke="#FFFBEF" strokeWidth="1.4" strokeLinecap="round" />
          <circle cx="23" cy="23.5" r="1.8" fill={RED} />
          <circle cx="23" cy="29.5" r="1.8" fill="#F3DFA8" />
          {/* 손목·발목 아이싱 */}
          <path d="M8 21.5 Q9.6 24 8 26.5 M38 21.5 Q36.4 24 38 26.5 M11.8 42.6 Q14.6 41.4 17.2 43.2 M28.8 43.2 Q31.4 41.4 34.2 42.6" fill="none" stroke="#FFFBEF" strokeWidth="1.3" strokeLinecap="round" />
        </svg>
      );
    case "candy":
      return (
        <svg width="40" height="50" viewBox="0 0 40 50" aria-hidden="true">
          <path d="M26 46 L26 16 Q26 5 17 5 Q8 5 8 14" fill="none" stroke="#fff" strokeWidth="8" strokeLinecap="round" />
          <path d="M26 46 L26 16 Q26 5 17 5 Q8 5 8 14" fill="none" stroke={RED} strokeWidth="8" strokeDasharray="5 6" />
        </svg>
      );
    case "bell":
      return (
        <svg width="44" height="46" viewBox="0 0 44 46" aria-hidden="true">
          <circle cx="22" cy="38" r="5" fill={RED} />
          <path d="M22 5 C12 5 9 15 9 24 L5 34 L39 34 L35 24 C35 15 32 5 22 5 Z" fill={c} stroke={c} strokeWidth="3" strokeLinejoin="round" />
          <rect x="5" y="31" width="34" height="4" rx="2" fill="#000" opacity=".12" />
          <path d="M15 14 Q17 10 21 9" fill="none" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" opacity=".7" />
        </svg>
      );
  }
}
