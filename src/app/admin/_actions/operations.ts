"use server";

/**
 * 운영 그룹 Server Action (권한 그룹: operations)
 *
 * 정기모임 회차·출결, QR 체크인 설정, 행사 타임테이블, 해커톤 설정의 쓰기를
 * 서버(Firebase Admin SDK)에서 처리합니다.
 *
 * ⚠️ 이 파일의 모든 export 함수는 외부에서 직접 호출할 수 있는 엔드포인트입니다.
 *    반드시 첫 줄에서 `requireAdminPermission("operations")`를 호출해야 합니다.
 *
 * 회원 본인의 QR 출석 체크는 관리자 기능이 아니므로 `/api/checkin`이 담당합니다.
 */

import type { AttendanceStatus, CheckinLocation } from "@/domain/entities";
import type { Hackathon, HackathonSecrets, HackathonVote } from "@/domain/hackathon/types";
import { requireAdminPermission } from "@/infrastructure/auth/requireAdminPermission";
import { attendanceServerRepository } from "@/infrastructure/repositories/server/attendanceServerRepository";
import { checkinConfigServerRepository } from "@/infrastructure/repositories/server/checkinConfigServerRepository";
import { eventServerRepository } from "@/infrastructure/repositories/server/eventServerRepository";
import { hackathonServerRepository } from "@/infrastructure/repositories/server/hackathonServerRepository";
import {
  meetingServerRepository,
  type MeetingInput,
} from "@/infrastructure/repositories/server/meetingServerRepository";

const GROUP = "operations";

// ==================== 정기모임 회차 ====================

/** 회차 추가 */
export async function createMeetingAction(data: MeetingInput): Promise<string> {
  await requireAdminPermission(GROUP);
  return meetingServerRepository.create(data);
}

/** 회차 수정 (기수·회차 번호 변경 시 출결 비정규화 필드도 갱신) */
export async function updateMeetingAction(
  id: string,
  data: Partial<MeetingInput>
): Promise<void> {
  await requireAdminPermission(GROUP);
  await meetingServerRepository.update(id, data);
}

/** 회차 삭제 (연결된 출결 기록 포함) */
export async function deleteMeetingAction(id: string): Promise<void> {
  await requireAdminPermission(GROUP);
  await meetingServerRepository.delete(id);
}

// ==================== 출결 ====================

/** 회차 출결 일괄 저장 */
export async function saveAttendancesAction(
  meeting: { id: string; generation: number; round: number },
  inputs: { memberId: string; status: AttendanceStatus }[]
): Promise<void> {
  await requireAdminPermission(GROUP);
  await attendanceServerRepository.saveMany(meeting, inputs);
}

/** 한 회원의 여러 회차 출결 일괄 저장 */
export async function saveMemberAttendancesAction(
  memberId: string,
  inputs: { meetingId: string; generation: number; round: number; status: AttendanceStatus }[]
): Promise<void> {
  await requireAdminPermission(GROUP);
  await attendanceServerRepository.saveManyForMember(memberId, inputs);
}

/** 기존 출결 기록의 상태만 일괄 변경 (체크인 시각 유지) */
export async function updateAttendanceStatusesAction(
  meetingId: string,
  updates: { memberId: string; status: AttendanceStatus }[]
): Promise<void> {
  await requireAdminPermission(GROUP);
  await attendanceServerRepository.updateStatuses(meetingId, updates);
}

// ==================== QR 체크인 설정 ====================

/** 체크인 대상 회차·개방 여부 설정 */
export async function setCheckinCurrentAction(
  meetingId: string | null,
  open: boolean
): Promise<void> {
  await requireAdminPermission(GROUP);
  await checkinConfigServerRepository.setCurrent(meetingId, open);
}

/** 체크인 허용 장소 설정 (null이면 기본값 강남구) */
export async function setCheckinLocationAction(location: CheckinLocation | null): Promise<void> {
  await requireAdminPermission(GROUP);
  await checkinConfigServerRepository.setLocation(location);
}

// ==================== 행사 타임테이블 ====================

/** 행사 생성 */
export async function createEventAction(data: Record<string, unknown>): Promise<string> {
  await requireAdminPermission(GROUP);
  return eventServerRepository.create(data);
}

/** 행사 수정 (병합 저장) */
export async function updateEventAction(id: string, data: Record<string, unknown>): Promise<void> {
  await requireAdminPermission(GROUP);
  await eventServerRepository.update(id, data);
}

/** 행사 삭제 */
export async function deleteEventAction(id: string): Promise<void> {
  await requireAdminPermission(GROUP);
  await eventServerRepository.delete(id);
}

// ==================== 해커톤 ====================

/** 해커톤 설정 부분 저장 */
export async function saveHackathonConfigAction(
  hackathonId: string,
  patch: Partial<Omit<Hackathon, "id">>
): Promise<void> {
  await requireAdminPermission(GROUP);
  await hackathonServerRepository.saveConfig(hackathonId, patch);
}

/** 해커톤 팀 제출 코드 조회 (공개 화면에서 읽지 않는 비밀 값) */
export async function getHackathonSecretsAction(
  hackathonId: string
): Promise<HackathonSecrets | null> {
  await requireAdminPermission(GROUP);
  return hackathonServerRepository.getSecrets(hackathonId);
}

/** 해커톤 투표 기록 조회 (투표자 정보가 있어 공개 화면에서 읽지 않음) */
export async function listHackathonVotesAction(hackathonId: string): Promise<HackathonVote[]> {
  await requireAdminPermission(GROUP);
  return hackathonServerRepository.listVotes(hackathonId);
}

/** 해커톤 팀 제출 코드 저장 */
export async function saveHackathonSecretsAction(
  hackathonId: string,
  secrets: HackathonSecrets
): Promise<void> {
  await requireAdminPermission(GROUP);
  await hackathonServerRepository.saveSecrets(hackathonId, secrets);
}
