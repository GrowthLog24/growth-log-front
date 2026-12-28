"use server";

/**
 * 운영 그룹 Server Action (권한 그룹: operations)
 *
 * 정기모임 회차·출결, QR 체크인 설정, 행사 타임테이블, 해커톤 설정, 송년회 회고 트리 관리를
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
import { memberServerRepository } from "@/infrastructure/repositories/server/memberServerRepository";
import {
  retroServerRepository,
  type AdminRetro,
} from "@/infrastructure/repositories/server/retroServerRepository";
import { assertDocumentId } from "@/infrastructure/repositories/server/adminWrites";
import { DEFAULT_RETRO_SETTINGS, type RetroParticipant, type RetroSettings } from "@/domain/retro/admin";
import { numberRetros } from "@/domain/retro/rules";
import { isValidIso } from "@/domain/retro/time";
import { demoRetroAdminData, isRetroDemo } from "@/app/reflection/demo";
import { IS_ADMIN_AUTH_BYPASSED } from "@/shared/constants/devAuth";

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

// ==================== 송년회 회고 트리 ====================

/**
 * 회고 어드민 권한 확인.
 * 로컬 데모(개발 서버 + ADMIN_AUTH_BYPASS + RETRO_DEMO_COUNT)일 때만 가짜 데이터로 화면을 보도록 건너뜁니다.
 * 운영 빌드에서는 IS_ADMIN_AUTH_BYPASSED·isRetroDemo가 항상 false라 늘 권한을 확인합니다.
 *
 * @returns {Promise<boolean>} 데모 모드면 true (쓰기는 하지 않음)
 */
async function requireRetroAdmin(): Promise<boolean> {
  if (IS_ADMIN_AUTH_BYPASSED && isRetroDemo()) return true;
  await requireAdminPermission(GROUP);
  return false;
}

/** 참여 명단에 넣는 출결 상태 (결석·사유 결석은 빼기) */
const RETRO_ATTENDING_STATUSES: readonly AttendanceStatus[] = ["present", "late"];

/** 어드민 목록의 회고 한 줄 (트리 번호 포함, 숨긴 회고는 번호 없음) */
export type RetroAdminRow = AdminRetro & { no: number | null };

/** /admin/reflection 화면 데이터 */
export interface RetroAdminData {
  settings: RetroSettings;
  /** 어드민에서 설정을 저장한 적이 있는지 (없으면 환경변수 코드로 받는 중) */
  settingsSaved: boolean;
  /** 환경변수 RETRO_SUBMIT_CODE가 있는지 */
  envCodeConfigured: boolean;
  retros: RetroAdminRow[];
  /** 참여 명단으로 고를 수 있는 최근 회차 */
  meetings: Array<{ id: string; title: string }>;
  /** 고른 회차 출결(출석·지각)에서 가져온 참여자 */
  attendees: RetroParticipant[];
}

/** 고른 회차의 출석·지각 회원을 참여자로 가져옵니다. */
async function loadRetroAttendees(meetingId: string | null): Promise<RetroParticipant[]> {
  if (!meetingId) return [];
  const records = await attendanceServerRepository.getByMeetingId(meetingId);
  const attending = records.filter((r) => RETRO_ATTENDING_STATUSES.includes(r.status));
  const members = await Promise.all(attending.map((r) => memberServerRepository.findById(r.memberId)));
  const result: RetroParticipant[] = [];
  for (let i = 0; i < attending.length; i++) {
    const member = members[i];
    if (!member) continue;
    result.push({ name: member.memberName, generation: member.generation ?? attending[i].generation, source: "attendance" });
  }
  return result;
}

/** 송년회 회고 어드민 데이터 조회 (이름·제출 코드가 있어 공개 화면에서 읽지 않음) */
export async function getRetroAdminDataAction(): Promise<RetroAdminData> {
  if (await requireRetroAdmin()) return demoRetroAdminData();

  const [saved, all, meetings] = await Promise.all([
    retroServerRepository.getSettings(),
    retroServerRepository.listForAdmin(),
    meetingServerRepository.listRecent(12),
  ]);
  const settings = saved ?? { ...DEFAULT_RETRO_SETTINGS };
  const numbered = new Map(numberRetros(all.filter((r) => !r.hidden)).map((r) => [r.id, r.no]));
  const retros: RetroAdminRow[] = all
    .map((r) => ({ ...r, no: numbered.get(r.id) ?? null }))
    .sort((a, b) => (a.no ?? Infinity) - (b.no ?? Infinity));

  return {
    settings,
    settingsSaved: saved !== null,
    envCodeConfigured: Boolean(process.env.RETRO_SUBMIT_CODE),
    retros,
    meetings: meetings.map((m) => ({ id: m.id, title: m.title })),
    attendees: await loadRetroAttendees(settings.meetingId),
  };
}

/** 송년회 회고 제출 설정 저장 (제출 스위치·코드·마감 시각·참여 명단·다시 보기 기한) */
export async function saveRetroSettingsAction(patch: Partial<RetroSettings>): Promise<void> {
  if (await requireRetroAdmin()) return;
  const clean: Partial<RetroSettings> = {};
  if (typeof patch.accepting === "boolean") clean.accepting = patch.accepting;
  if (typeof patch.submitCode === "string") clean.submitCode = patch.submitCode.trim().slice(0, 40);
  if (patch.deadline === null) clean.deadline = null;
  else if (patch.deadline !== undefined) {
    if (!isValidIso(patch.deadline)) throw new Error("마감 시각 형식이 올바르지 않습니다.");
    clean.deadline = new Date(patch.deadline).toISOString();
  }
  if (patch.meetingId === null || typeof patch.meetingId === "string") {
    clean.meetingId = patch.meetingId ? assertDocumentId(patch.meetingId) : null;
  }
  if (typeof patch.participantText === "string") clean.participantText = patch.participantText.slice(0, 20000);
  if (patch.viewUntil === null) clean.viewUntil = null;
  else if (patch.viewUntil !== undefined) {
    if (!isValidIso(patch.viewUntil)) throw new Error("다시 보기 기한 형식이 올바르지 않습니다.");
    clean.viewUntil = new Date(patch.viewUntil).toISOString();
  }
  await retroServerRepository.saveSettings(clean);
}

/** 개인 다운로드 링크가 없는 회고에 링크를 만들기 (이미 있는 링크는 그대로) */
export async function createRetroDownloadLinksAction(): Promise<{ created: number }> {
  if (await requireRetroAdmin()) return { created: 0 };
  return { created: await retroServerRepository.ensureDownloadTokens() };
}

/** 회고 하나의 개인 다운로드 링크를 새로 만들기 (예전 링크는 막힘) */
export async function regenerateRetroDownloadLinkAction(id: string): Promise<void> {
  if (await requireRetroAdmin()) return;
  await retroServerRepository.regenerateDownloadToken(assertDocumentId(id));
}

/** 송년회 회고를 트리에서 숨기거나 다시 보이기 */
export async function setRetroHiddenAction(id: string, hidden: boolean): Promise<void> {
  if (await requireRetroAdmin()) return;
  await retroServerRepository.setHidden(assertDocumentId(id), hidden === true);
}

/** 송년회 회고 완전히 삭제 (되돌릴 수 없음) */
export async function deleteRetroAction(id: string): Promise<void> {
  if (await requireRetroAdmin()) return;
  await retroServerRepository.delete(assertDocumentId(id));
}
