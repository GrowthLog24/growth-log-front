import type { AttendanceStatus, CheckinConfig } from "@/domain/entities";
import { isInCheckinArea } from "./geo";

/**
 * 회원 QR 체크인 요청 본문
 */
export interface CheckinRequest {
  meetingId: string;
  memberId: string;
  latitude: number;
  longitude: number;
}

/**
 * 체크인 판정 결과
 *
 * - record: 출석(present)으로 기록
 * - already-attended: 이미 출석·지각으로 기록되어 있어 변경하지 않음
 * - closed: 체크인이 닫혔거나 다른 회차로 바뀜
 * - out-of-area: 허용 장소 밖
 */
export type CheckinDecision =
  | { kind: "record" }
  | { kind: "already-attended" }
  | { kind: "closed" }
  | { kind: "out-of-area"; place: string };

/** 기본 체크인 장소 표시 이름 */
export const DEFAULT_CHECKIN_PLACE = "라운지(강남구)";

function isNonEmptyString(value: unknown): value is string {
  return (
    typeof value === "string" &&
    value.trim().length > 0 &&
    value.length <= 200 &&
    !value.includes("/")
  );
}

/**
 * 요청 본문을 체크인 요청으로 검증합니다.
 *
 * @param {unknown} body - 요청 본문
 * @returns {CheckinRequest | null} 형식이 올바르면 요청, 아니면 null
 *
 * @example
 * parseCheckinRequest({ meetingId: "m1", memberId: "u1", latitude: 37.5, longitude: 127 });
 * // => { meetingId: "m1", memberId: "u1", latitude: 37.5, longitude: 127 }
 */
export function parseCheckinRequest(body: unknown): CheckinRequest | null {
  if (typeof body !== "object" || body === null || Array.isArray(body)) return null;
  const { meetingId, memberId, latitude, longitude } = body as Record<string, unknown>;
  if (!isNonEmptyString(meetingId) || !isNonEmptyString(memberId)) return null;
  if (typeof latitude !== "number" || !Number.isFinite(latitude)) return null;
  if (typeof longitude !== "number" || !Number.isFinite(longitude)) return null;
  return { meetingId: meetingId.trim(), memberId: memberId.trim(), latitude, longitude };
}

/**
 * 서버에서 읽은 체크인 설정·기존 출결로 이번 체크인을 판정합니다.
 *
 * 판정 순서: 체크인 개방·회차 일치 → 이미 출석 → 위치
 *
 * @param {object} params - 판정 입력
 * @param {Pick<CheckinConfig, "open" | "meetingId" | "location"> | null} params.config - 현재 체크인 설정
 * @param {CheckinRequest} params.request - 체크인 요청
 * @param {AttendanceStatus | null} params.existingStatus - 이 회차의 기존 출결 상태
 * @returns {CheckinDecision} 판정 결과
 */
export function decideCheckin(params: {
  config: Pick<CheckinConfig, "open" | "meetingId" | "location"> | null;
  request: CheckinRequest;
  existingStatus: AttendanceStatus | null;
}): CheckinDecision {
  const { config, request, existingStatus } = params;

  if (!config || !config.open || config.meetingId !== request.meetingId) {
    return { kind: "closed" };
  }
  if (existingStatus === "present" || existingStatus === "late") {
    return { kind: "already-attended" };
  }
  if (!isInCheckinArea(request.latitude, request.longitude, config.location)) {
    return { kind: "out-of-area", place: config.location?.address ?? DEFAULT_CHECKIN_PLACE };
  }
  return { kind: "record" };
}
