import styles from "./holidayBackdrop.module.css";

/**
 * 송년회 발표 슬라이드와 같은 배경 장식 (1440 x 900 좌표계 SVG)
 *
 * 짙은 숲색 위에 전구 가랜드 · 매달린 오너먼트 · 네 갈래 반짝이 · 보케 · 금가루 · 금색 원.
 * 트리 화면(1440x900 고정 무대)에서는 그대로, 작성 화면에서는 화면을 덮도록(slice) 늘려 씁니다.
 */

export const HOLIDAY = {
  gold: "#E3C27A",
  goldSoft: "#F3DFA8",
  cream: "#FFFBEF",
  red: "#B23A48",
  pine: "#1F4A30",
} as const;

const W = 1440;

interface Hanging {
  x: number;
  /** 줄 길이 */
  len: number;
  r: number;
  color: "gold" | "red";
}

interface HolidayBackdropProps {
  /** 매달린 오너먼트 */
  hangings?: readonly Hanging[];
  /** 금색 원 (가운데 x, y, 반지름) */
  ring?: { cx: number; cy: number; r: number };
  /** 화면을 덮도록 늘릴지 (작성 화면) */
  cover?: boolean;
  /** SVG 그라데이션 id 앞머리 (한 페이지에 둘 이상 쓸 때만 바꿈) */
  idPrefix?: string;
  className?: string;
}

type Pt = { x: number; y: number };

/** 위쪽에서 처지는 전구 줄 한 가닥의 곡선과 전구 자리 */
function swags(phase: number, span: number, top: number, dip: number, gap: number) {
  const paths: string[] = [];
  const bulbs: Pt[] = [];
  for (let x0 = -span + phase; x0 < W + span; x0 += span) {
    const x1 = x0 + span;
    const cx = (x0 + x1) / 2;
    const cy = top + dip * 2;
    paths.push(`M${x0} ${top} Q${cx} ${cy} ${x1} ${top}`);
    const n = Math.round(span / gap);
    for (let k = 1; k < n; k++) {
      const t = k / n;
      const x = (1 - t) ** 2 * x0 + 2 * (1 - t) * t * cx + t ** 2 * x1;
      const y = (1 - t) ** 2 * top + 2 * (1 - t) * t * cy + t ** 2 * top;
      if (x > -10 && x < W + 10) bulbs.push({ x: Math.round(x), y: Math.round(y) });
    }
  }
  return { paths, bulbs };
}

const STRINGS = [swags(0, 360, 6, 32, 44), swags(170, 420, 2, 50, 46)];

/** 고정 시드로 금가루·보케 자리를 만든다 (서버/클라이언트 같은 결과) */
function scatter() {
  let seed = 19;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const dust: Array<Pt & { r: number; gold: boolean; delay: string }> = [];
  for (let k = 0; k < 90; k++) {
    dust.push({
      x: Math.round(rnd() * W),
      y: Math.round(120 + rnd() * 780),
      r: Number((0.8 + rnd() * 1.8).toFixed(1)),
      gold: k % 3 !== 0,
      delay: `-${(rnd() * 4).toFixed(1)}s`,
    });
  }
  const bokeh: Array<Pt & { r: number }> = [];
  for (let k = 0; k < 16; k++) {
    bokeh.push({ x: Math.round(rnd() * W), y: Math.round(140 + rnd() * 740), r: Math.round(24 + rnd() * 34) });
  }
  return { dust, bokeh };
}

const SCATTER = scatter();

const SPARKLES: ReadonlyArray<Pt & { s: number }> = [
  { x: 30, y: 470, s: 0.9 }, { x: 556, y: 300, s: 0.6 }, { x: 760, y: 360, s: 0.8 }, { x: 1250, y: 190, s: 1.1 },
  { x: 1385, y: 300, s: 0.7 }, { x: 36, y: 760, s: 0.8 }, { x: 640, y: 840, s: 1.1 }, { x: 1330, y: 790, s: 1 },
  { x: 900, y: 860, s: 0.6 }, { x: 1150, y: 610, s: 0.7 },
];

/** 네 갈래 반짝이 (가운데 0,0, 크기 1이면 지름 약 44px) */
const SPARKLE_PATH = "M0 -22 C2 -6 6 -2 22 0 C6 2 2 6 0 22 C-2 6 -6 2 -22 0 C-6 -2 -2 -6 0 -22 Z";

/**
 * 송년회 배경 장식
 */
export function HolidayBackdrop({ hangings = [], ring, cover = false, className, idPrefix = "holiday" }: HolidayBackdropProps) {
  const id = idPrefix;
  return (
    <svg
      className={`${styles.backdrop} ${className ?? ""}`}
      viewBox="0 0 1440 900"
      preserveAspectRatio={cover ? "xMidYMin slice" : "none"}
      aria-hidden="true"
    >
      <defs>
        <radialGradient id={`${id}-glow`}>
          <stop offset="0" stopColor={HOLIDAY.goldSoft} stopOpacity=".55" />
          <stop offset="1" stopColor={HOLIDAY.gold} stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`${id}-ball`} cx=".35" cy=".3" r=".75">
          <stop offset="0" stopColor="#fff" stopOpacity=".35" />
          <stop offset=".5" stopColor="#fff" stopOpacity="0" />
        </radialGradient>
      </defs>

      {SCATTER.bokeh.map((b, k) => (
        <circle key={`b${k}`} cx={b.x} cy={b.y} r={b.r} fill="#fff" opacity=".045" />
      ))}

      {ring && (
        <g fill="none" stroke={HOLIDAY.gold}>
          <circle cx={ring.cx} cy={ring.cy} r={ring.r} strokeOpacity=".45" strokeWidth="1.5" />
          <circle cx={ring.cx} cy={ring.cy} r={ring.r + 26} strokeOpacity=".18" strokeWidth="1" />
        </g>
      )}

      {SCATTER.dust.map((d, k) => (
        <circle key={`d${k}`} className={styles.twinkle} style={{ animationDelay: d.delay }}
          cx={d.x} cy={d.y} r={d.r} fill={d.gold ? HOLIDAY.gold : "#fff"} opacity=".7" />
      ))}

      {hangings.map((h, k) => (
        <g key={`h${k}`} className={styles.swing} style={{ transformOrigin: `${h.x}px 0px`, animationDelay: `-${k * 0.7}s` }}>
          <line x1={h.x} y1="0" x2={h.x} y2={h.len} stroke={HOLIDAY.gold} strokeOpacity=".8" strokeWidth="1.5" />
          <rect x={h.x - h.r * 0.28} y={h.len - 3} width={h.r * 0.56} height={h.r * 0.36} rx="2" fill={HOLIDAY.gold} />
          <circle cx={h.x} cy={h.len + h.r} r={h.r} fill={h.color === "gold" ? HOLIDAY.gold : HOLIDAY.red} />
          <circle cx={h.x} cy={h.len + h.r} r={h.r} fill={`url(#${id}-ball)`} />
          <circle cx={h.x - h.r * 0.35} cy={h.len + h.r * 0.6} r={h.r * 0.16} fill="#fff" opacity=".75" />
        </g>
      ))}

      {STRINGS.map((s, k) => (
        <g key={`s${k}`}>
          {s.paths.map((d, j) => (
            <path key={j} d={d} fill="none" stroke={HOLIDAY.gold} strokeOpacity=".75" strokeWidth="1.4" />
          ))}
          {s.bulbs.map((b, j) => (
            <g key={j} className={styles.twinkle} style={{ animationDelay: `-${((j * 0.37 + k * 0.9) % 2.4).toFixed(2)}s` }}>
              <circle cx={b.x} cy={b.y} r="12" fill={`url(#${id}-glow)`} />
              <circle cx={b.x} cy={b.y} r="4.6" fill="#FFF3C4" />
            </g>
          ))}
        </g>
      ))}

      {SPARKLES.map((p, k) => (
        <path key={`p${k}`} className={styles.twinkle} style={{ animationDelay: `-${(k * 0.6).toFixed(1)}s` }}
          d={SPARKLE_PATH} transform={`translate(${p.x} ${p.y}) scale(${p.s})`} fill={HOLIDAY.cream} />
      ))}
    </svg>
  );
}
