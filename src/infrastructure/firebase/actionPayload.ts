import { Timestamp } from "firebase/firestore";

/**
 * Server Action으로 넘길 수 있도록 Firestore Timestamp를 Date로 바꾼 타입
 *
 * Server Action 인자는 직렬화 가능한 값(원시값, 배열, 일반 객체, Date 등)만 허용합니다.
 * 클라이언트 SDK의 Timestamp는 클래스 인스턴스라 그대로 넘길 수 없습니다.
 */
export type ActionPayload<T> = T extends Timestamp
  ? Date
  : T extends Date
    ? Date
    : T extends readonly (infer U)[]
      ? ActionPayload<U>[]
      : T extends object
        ? { [K in keyof T]: ActionPayload<T[K]> }
        : T;

/**
 * Server Action 인자로 넘기기 전에 값 안의 Timestamp를 모두 Date로 바꿉니다.
 *
 * 서버의 Admin SDK는 Date를 Firestore Timestamp로 저장하므로 저장 형식은 그대로입니다.
 * 원본 값은 변경하지 않고 새 값을 반환합니다.
 *
 * @template T - 변환할 값의 타입
 * @param {T} value - 변환할 값
 * @returns {ActionPayload<T>} Timestamp가 Date로 바뀐 값
 *
 * @example
 * toActionPayload({ title: "공지", publishedAt: Timestamp.fromMillis(0) });
 * // => { title: "공지", publishedAt: new Date(0) }
 */
export function toActionPayload<T>(value: T): ActionPayload<T> {
  return convert(value) as ActionPayload<T>;
}

function convert(value: unknown): unknown {
  if (value instanceof Timestamp) return value.toDate();
  if (value instanceof Date) return new Date(value.getTime());
  if (Array.isArray(value)) {
    const result: unknown[] = [];
    for (const item of value) {
      result.push(convert(item));
    }
    return result;
  }
  if (value !== null && typeof value === "object") {
    const result: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value)) {
      result[key] = convert(item);
    }
    return result;
  }
  return value;
}
