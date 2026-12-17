/**
 * 회고 트리 안 오너먼트·전구 자리 계산
 *
 * 좌표계는 800 x 880 (RetroTree의 트리 SVG와 같은 공간)입니다.
 */

export type Point = { x: number; y: number };

const TIERS: Array<[top: number, bottom: number, halfWidth: number]> = [
  [430, 730, 378],
  [290, 570, 318],
  [165, 410, 248],
  [80, 265, 168],
];

// 가랜드 곡선: [x0, y0, cx, cy, x1, y1, 전구 수]
const GARLANDS: Array<[number, number, number, number, number, number, number]> = [
  [318, 205, 400, 245, 486, 190, 6],
  [255, 325, 390, 385, 548, 318, 8],
  [212, 470, 400, 530, 588, 462, 10],
  [160, 640, 400, 705, 640, 632, 12],
];

/**
 * 가랜드 전구 자리를 계산합니다.
 *
 * @returns {Point[]} 전구 좌표
 */
export function garlandPoints(): Point[] {
  const pts: Point[] = [];
  for (const [x0, y0, cx, cy, x1, y1, n] of GARLANDS) {
    for (let k = 0; k < n; k++) {
      const t = (k + 0.5) / n;
      const a = (1 - t) ** 2, b = 2 * (1 - t) * t, c = t ** 2;
      pts.push({ x: a * x0 + b * cx + c * x1, y: a * y0 + b * cy + c * y1 });
    }
  }
  return pts;
}

function halfWidthAt(y: number): number {
  let m = 0;
  for (const [top, bottom, hw] of TIERS) {
    if (y >= top && y <= bottom + 10) m = Math.max(m, hw * Math.min(1, (y - top) / (bottom - top)));
  }
  return m;
}

/**
 * 오너먼트 자리를 계산합니다. 같은 개수면 항상 같은 자리에 달리도록 고정 시드를 씁니다.
 *
 * @param {number} n - 오너먼트 수
 * @returns {Point[]} 오너먼트 좌표 (자리가 모자라면 n보다 적을 수 있음)
 */
export function layoutOrnaments(n: number): Point[] {
  let seed = 20261219;
  const rnd = () => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return seed / 2147483648;
  };
  const garland = garlandPoints();
  const pts: Point[] = [];
  let gap = 70;
  for (let tries = 0; pts.length < n && tries < 60000; tries++) {
    // 자리가 안 나면 간격을 조금씩 줄인다 (회고가 많을 때)
    if (tries > 0 && tries % 4000 === 0) gap = Math.max(30, gap - 6);
    const y = 140 + rnd() * 560;
    const w = halfWidthAt(y + 30) - 40;
    if (w < 10) continue;
    const x = 400 + (rnd() * 2 - 1) * w;
    if (garland.some((g) => (g.x - x) ** 2 + (g.y - (y + 40)) ** 2 < 24 * 24)) continue;
    if (pts.every((p) => (p.x - x) ** 2 + (p.y - y) ** 2 > gap * gap)) pts.push({ x, y });
  }
  return pts;
}
