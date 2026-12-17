/**
 * 회고 마감 시각 다루기 (모두 한국 시간 KST, UTC+9 고정)
 *
 * 저장은 ISO 문자열(UTC), 어드민 입력칸은 datetime-local 값("2026-12-18T23:59")을 KST로 봅니다.
 */

const KST_OFFSET_MS = 9 * 60 * 60 * 1000;
const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"] as const;

const two = (n: number) => String(n).padStart(2, "0");

/** ISO → KST 기준 연·월·일·시·분·요일 */
function kstParts(iso: string) {
  const d = new Date(new Date(iso).getTime() + KST_OFFSET_MS);
  return {
    year: d.getUTCFullYear(),
    month: d.getUTCMonth() + 1,
    day: d.getUTCDate(),
    hour: d.getUTCHours(),
    minute: d.getUTCMinutes(),
    second: d.getUTCSeconds(),
    weekday: WEEKDAYS[d.getUTCDay()],
  };
}

/**
 * 값이 올바른 시각 문자열인지 확인합니다.
 *
 * @param {unknown} value - 확인할 값
 * @returns {boolean} Date로 읽을 수 있는 문자열이면 true
 */
export function isValidIso(value: unknown): value is string {
  return typeof value === "string" && value !== "" && !Number.isNaN(new Date(value).getTime());
}

/**
 * 어드민 입력칸 값(KST)을 ISO로 바꿉니다.
 *
 * @param {string} value - "YYYY-MM-DDTHH:mm" (KST)
 * @returns {string | null} ISO 문자열, 형식이 틀리면 null
 *
 * @example
 * kstInputToIso("2026-12-18T23:59"); // => "2026-12-18T14:59:00.000Z"
 */
export function kstInputToIso(value: string): string | null {
  const m = value.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/);
  if (!m) return null;
  const [, y, mo, d, h, mi] = m.map(Number);
  const utc = Date.UTC(y, mo - 1, d, h, mi) - KST_OFFSET_MS;
  return Number.isNaN(utc) ? null : new Date(utc).toISOString();
}

/**
 * ISO를 어드민 입력칸 값(KST)으로 바꿉니다.
 *
 * @param {string} iso - ISO 문자열
 * @returns {string} "YYYY-MM-DDTHH:mm"
 */
export function isoToKstInput(iso: string): string {
  const p = kstParts(iso);
  return `${p.year}-${two(p.month)}-${two(p.day)}T${two(p.hour)}:${two(p.minute)}`;
}

/**
 * 마감 시각을 화면용으로 씁니다.
 *
 * @param {string} iso - ISO 문자열
 * @returns {string} "12.18(금) 23:59"
 */
export function formatKstDeadline(iso: string): string {
  const p = kstParts(iso);
  return `${two(p.month)}.${two(p.day)}(${p.weekday}) ${two(p.hour)}:${two(p.minute)}`;
}

/**
 * 현재 시각을 시계처럼 씁니다.
 *
 * @param {number} now - epoch ms
 * @returns {string} "14:05:09" (KST)
 */
export function formatKstClock(now: number): string {
  const p = kstParts(new Date(now).toISOString());
  return `${two(p.hour)}:${two(p.minute)}:${two(p.second)}`;
}

/**
 * 남은 시간을 짧게 씁니다. 큰 단위 두 개까지만 보여 줍니다.
 *
 * @param {number} ms - 남은 밀리초 (0 이하면 "마감")
 * @returns {string} "1일 3시간", "3시간 20분", "12분", "1분 미만", "마감"
 */
export function formatRemaining(ms: number): string {
  if (ms <= 0) return "마감";
  const totalMinutes = Math.floor(ms / 60000);
  if (totalMinutes < 1) return "1분 미만";
  const days = Math.floor(totalMinutes / 1440);
  const hours = Math.floor((totalMinutes % 1440) / 60);
  const minutes = totalMinutes % 60;
  if (days > 0) return hours > 0 ? `${days}일 ${hours}시간` : `${days}일`;
  if (hours > 0) return minutes > 0 ? `${hours}시간 ${minutes}분` : `${hours}시간`;
  return `${minutes}분`;
}
