/**
 * 송년회 회고 운영 규칙 (어드민)
 *
 * - 제출 설정: 제출 받기 스위치와 제출 코드 (서버 전용 문서에 저장)
 * - 참여 명단: 정기모임 출결 기록 + 운영진이 붙여넣은 "이름 기수" 목록
 * - 미제출자 확인: 참여 명단과 제출한 이름을 이름 키(retroNameKey)로 비교
 */

import { isValidSubmitCode, retroNameKey } from "./rules";
import { isValidIso } from "./time";

/** 제출 설정 (Firestore retroAdmin/settings, 서버에서만 읽고 씀) */
export interface RetroSettings {
  /** 제출 받는 중인지 */
  accepting: boolean;
  /** 제출 코드 (대소문자·앞뒤 공백 무시하고 비교) */
  submitCode: string;
  /** 제출 마감 시각 (ISO). 없으면 마감 없이 스위치로만 닫음 */
  deadline: string | null;
  /** 참여 명단으로 쓸 정기모임 회차 ID */
  meetingId: string | null;
  /** 붙여넣은 참여 명단 원문 (한 줄에 "이름 기수") */
  participantText: string;
  /** 트리·회고 보기·개인 링크를 열어 두는 마지막 시각 (ISO). 없으면 기한 없음 */
  viewUntil: string | null;
}

/** 다시 보기 기본 기한: 2027.01.31(일) 23:59 KST */
export const DEFAULT_RETRO_VIEW_UNTIL = "2027-01-31T14:59:00.000Z";

/** 제출 설정 기본값 */
export const DEFAULT_RETRO_SETTINGS: RetroSettings = {
  accepting: true,
  submitCode: "",
  deadline: null,
  meetingId: null,
  participantText: "",
  viewUntil: DEFAULT_RETRO_VIEW_UNTIL,
};

/** 참여자 한 명 */
export interface RetroParticipant {
  name: string;
  /** 기수 (모르면 null) */
  generation: number | null;
  /** 어디서 온 명단인지 */
  source: "attendance" | "pasted";
}

/** 제출 가능 여부 판단 결과 */
export type RetroSubmitGate = { ok: true } | { ok: false; reason: "closed" | "deadline" | "code" };

/**
 * 제출을 받을 수 있는지 판단합니다.
 *
 * 어드민에서 설정을 저장했으면 그 설정(스위치·마감 시각·코드)을 따르고,
 * 아직 설정이 없으면 환경변수 코드(RETRO_SUBMIT_CODE)로 확인합니다. 둘 다 없으면 받지 않습니다.
 *
 * @param {RetroSettings | null} settings - 어드민 설정 (없으면 null)
 * @param {string | undefined} envCode - 환경변수 제출 코드
 * @param {unknown} given - 사용자가 입력한 코드
 * @param {number} now - 지금 시각 (epoch ms)
 * @returns {RetroSubmitGate} 판단 결과
 */
export function checkRetroSubmitGate(
  settings: RetroSettings | null,
  envCode: string | undefined,
  given: unknown,
  now: number,
): RetroSubmitGate {
  if (settings) {
    if (!settings.accepting) return { ok: false, reason: "closed" };
    if (isDeadlinePassed(settings.deadline, now)) return { ok: false, reason: "deadline" };
    return isValidSubmitCode(given, settings.submitCode) ? { ok: true } : { ok: false, reason: "code" };
  }
  return isValidSubmitCode(given, envCode) ? { ok: true } : { ok: false, reason: "code" };
}

/**
 * 마감 시각이 지났는지 확인합니다. 마감 시각 그 순간까지는 받습니다.
 *
 * @param {string | null} deadline - 마감 시각 (ISO, 없으면 마감 없음)
 * @param {number} now - 지금 시각 (epoch ms)
 * @returns {boolean} 지났으면 true
 */
export function isDeadlinePassed(deadline: string | null, now: number): boolean {
  return deadline != null && now > new Date(deadline).getTime();
}

/**
 * 트리·회고 보기를 아직 열어 두는지 확인합니다. 기한 그 순간까지는 열어 둡니다.
 *
 * @param {string | null} viewUntil - 다시 보기 기한 (ISO, 없으면 기한 없음)
 * @param {number} now - 지금 시각 (epoch ms)
 * @returns {boolean} 볼 수 있으면 true
 */
export function isRetroViewOpen(viewUntil: string | null, now: number): boolean {
  return !isDeadlinePassed(viewUntil, now);
}

/**
 * 저장된 값을 제출 설정으로 정리합니다. 모양이 맞지 않는 칸은 기본값을 씁니다.
 *
 * @param {unknown} value - Firestore 문서 데이터
 * @returns {RetroSettings} 제출 설정
 */
export function toRetroSettings(value: unknown): RetroSettings {
  if (typeof value !== "object" || value === null) return { ...DEFAULT_RETRO_SETTINGS };
  const v = value as Record<string, unknown>;
  return {
    accepting: typeof v.accepting === "boolean" ? v.accepting : DEFAULT_RETRO_SETTINGS.accepting,
    submitCode: typeof v.submitCode === "string" ? v.submitCode : "",
    deadline: isValidIso(v.deadline) ? v.deadline : null,
    meetingId: typeof v.meetingId === "string" && v.meetingId ? v.meetingId : null,
    participantText: typeof v.participantText === "string" ? v.participantText : "",
    viewUntil: v.viewUntil === null ? null : isValidIso(v.viewUntil) ? v.viewUntil : DEFAULT_RETRO_VIEW_UNTIL,
  };
}

/**
 * 붙여넣은 명단을 참여자 목록으로 바꿉니다.
 *
 * 한 줄에 한 명씩, 이름 뒤에 기수를 붙입니다. 쉼표·탭·공백 모두 구분자로 받습니다.
 * 기수가 없으면 generation은 null입니다. 빈 줄은 건너뜁니다.
 *
 * @param {string} text - 붙여넣은 원문
 * @returns {RetroParticipant[]} 참여자 (source: "pasted")
 *
 * @example
 * parseParticipantText("김그로 6\n이로그, 5기\n박성장");
 * // => [{ name: "김그로", generation: 6 }, { name: "이로그", generation: 5 }, { name: "박성장", generation: null }]
 */
export function parseParticipantText(text: string): RetroParticipant[] {
  const result: RetroParticipant[] = [];
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim().replace(/[,\t]+/g, " ").replace(/\s+/g, " ").trim();
    if (!line) continue;
    const match = line.match(/^(.*?)\s*\(?(\d{1,2})\s*기?\)?$/);
    if (match && match[1].trim()) {
      result.push({ name: match[1].trim(), generation: Number(match[2]), source: "pasted" });
    } else {
      result.push({ name: line, generation: null, source: "pasted" });
    }
  }
  return result;
}

/**
 * 제출한 이름을 비교용 키로 바꿉니다. "김그로(6기)", "김그로 6기"처럼 붙인 기수는 떼고 봅니다.
 *
 * @param {string} name - 이름
 * @returns {string} 비교용 키
 */
export function participantKey(name: string): string {
  return retroNameKey(name.replace(/[([]?\s*\d{1,2}\s*기\s*[)\]]?/g, ""));
}

/**
 * 출결 명단과 붙여넣은 명단을 합칩니다. 같은 이름(participantKey)은 한 명으로 칩니다.
 * 겹치면 출결 쪽을 남기고, 기수가 비어 있으면 다른 쪽 기수로 채웁니다.
 *
 * @param {readonly RetroParticipant[]} fromAttendance - 출결 명단
 * @param {readonly RetroParticipant[]} pasted - 붙여넣은 명단
 * @returns {RetroParticipant[]} 합친 명단 (기수 → 이름 순)
 */
export function mergeParticipants(
  fromAttendance: readonly RetroParticipant[],
  pasted: readonly RetroParticipant[],
): RetroParticipant[] {
  const byKey = new Map<string, RetroParticipant>();
  for (const p of [...fromAttendance, ...pasted]) {
    const key = participantKey(p.name);
    if (!key) continue;
    const existing = byKey.get(key);
    if (!existing) {
      byKey.set(key, { ...p });
    } else if (existing.generation == null && p.generation != null) {
      existing.generation = p.generation;
    }
  }
  return [...byKey.values()].sort(
    (a, b) => (a.generation ?? 99) - (b.generation ?? 99) || a.name.localeCompare(b.name, "ko"),
  );
}

/** 미제출자 확인 결과 */
export interface RetroSubmissionCheck {
  /** 명단의 참여자와 제출 여부 */
  rows: Array<{ participant: RetroParticipant; retroId: string | null }>;
  /** 명단에서 찾지 못한 제출 (이름 오타·명단 누락 확인용) */
  unmatched: Array<{ id: string; name: string }>;
}

/**
 * 참여 명단과 제출한 이름을 비교합니다.
 *
 * @param {readonly RetroParticipant[]} participants - 참여 명단
 * @param {ReadonlyArray<{ id: string; name: string }>} submissions - 제출 (id, 이름)
 * @returns {RetroSubmissionCheck} 비교 결과
 */
export function checkRetroSubmissions(
  participants: readonly RetroParticipant[],
  submissions: ReadonlyArray<{ id: string; name: string }>,
): RetroSubmissionCheck {
  const byKey = new Map<string, string>();
  for (const s of submissions) {
    const key = participantKey(s.name);
    if (key && !byKey.has(key)) byKey.set(key, s.id);
  }

  const matched = new Set<string>();
  const rows: RetroSubmissionCheck["rows"] = [];
  for (const participant of participants) {
    const key = participantKey(participant.name);
    const retroId = byKey.get(key) ?? null;
    if (retroId) matched.add(key);
    rows.push({ participant, retroId });
  }

  const unmatched: RetroSubmissionCheck["unmatched"] = [];
  for (const s of submissions) {
    if (!matched.has(participantKey(s.name))) unmatched.push({ id: s.id, name: s.name });
  }
  return { rows, unmatched };
}
