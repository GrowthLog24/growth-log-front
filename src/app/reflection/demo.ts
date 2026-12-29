import "server-only";

import { readFile } from "node:fs/promises";
import path from "node:path";
import { DEFAULT_RETRO_VIEW_UNTIL } from "@/domain/retro/admin";
import { ORNAMENT_KINDS } from "@/domain/retro/ornaments";
import type { TreeRetro } from "@/presentation/components/retro/RetroTree";
import type { RetroAdminData } from "@/app/admin/_actions/operations";

/**
 * 회고 트리 로컬 데모 모드
 *
 * `next dev`에서 RETRO_DEMO_COUNT 환경변수를 주면 Firestore 대신 가짜 회고로 화면을 그립니다.
 * 제출도 저장하지 않고 성공 응답만 돌려줍니다. 프로덕션 빌드에서는 절대 켜지지 않습니다.
 *
 * 예) RETRO_DEMO_COUNT=28 RETRO_SUBMIT_CODE=demo npx next dev --webpack
 */

const DEMO_KEYWORDS = [
  "버티기", "첫 배포", "러닝", "이직", "번아웃", "사이드프로젝트", "독서", "발표", "리팩토링", "건강검진",
  "새벽 공부", "여행", "팀장", "글쓰기", "다이어트", "자격증", "코드리뷰", "이사", "취업", "운동 루틴",
];

/**
 * 데모 모드가 켜져 있는지 확인합니다.
 *
 * @returns {boolean} 개발 서버이고 RETRO_DEMO_COUNT가 있으면 true
 */
export function isRetroDemo(): boolean {
  return process.env.NODE_ENV === "development" && Boolean(process.env.RETRO_DEMO_COUNT);
}

/**
 * 가짜 회고 목록을 만듭니다. 오너먼트는 일부만 고른 것으로 둡니다.
 *
 * @returns {TreeRetro[]} 번호 순 가짜 회고
 */
export function demoRetros(): TreeRetro[] {
  const count = Math.max(0, Math.min(120, Number(process.env.RETRO_DEMO_COUNT) || 0));
  const result: TreeRetro[] = [];
  for (let i = 0; i < count; i++) {
    result.push({
      id: `demo${i + 1}`,
      no: i + 1,
      slot: i,
      ornament: i % 3 === 0 ? null : ORNAMENT_KINDS[i % ORNAMENT_KINDS.length],
      keywords: [0, 1, 2].map((k) => DEMO_KEYWORDS[(i * 3 + k * 7) % DEMO_KEYWORDS.length]),
    });
  }
  return result;
}

/**
 * 데모 회고 본문으로 양식 HTML을 돌려줍니다.
 *
 * @returns {Promise<string>} HTML
 */
export function demoHtml(): Promise<string> {
  return readFile(path.join(process.cwd(), "public/downloads/reflection-2026-template.html"), "utf8");
}

/** 데모 마감 시각: 12.18(금) 23:59 KST */
export const DEMO_DEADLINE = "2026-12-18T14:59:00.000Z";

const DEMO_NAMES = ["김그로", "이로그", "박성장", "최회고", "정트리", "강배포", "윤러닝", "임독서", "한발표", "오리팩"];

/**
 * 어드민 화면용 가짜 데이터. 이름 일부는 참여 명단에 없게, 명단 일부는 미제출로 둡니다.
 *
 * @returns {RetroAdminData} 어드민 데이터
 */
export function demoRetroAdminData(): RetroAdminData {
  const retros = demoRetros().map((r, i) => ({
    ...r,
    keywords: [...r.keywords],
    shuffleKey: i / 100,
    name: i < DEMO_NAMES.length ? DEMO_NAMES[i] : `멤버${i + 1}`,
    hidden: i === 4,
    htmlBytes: 40_000 + i * 37_000,
    submittedAt: new Date(Date.UTC(2026, 11, 16, 3 + i)).toISOString(),
    updatedAt: new Date(Date.UTC(2026, 11, 17, 1 + i)).toISOString(),
    downloadToken: i % 4 === 3 ? null : `demo${String(i).padStart(4, "0")}`.padEnd(32, "x"),
  }));
  let no = 0;
  return {
    settings: { accepting: true, submitCode: "demo", deadline: DEMO_DEADLINE, meetingId: "demo-meeting", participantText: "윤러닝 6\n새친구 6기\n임독서, 5", viewUntil: DEFAULT_RETRO_VIEW_UNTIL },
    settingsSaved: true,
    envCodeConfigured: true,
    retros: retros.map((r) => ({ ...r, no: r.hidden ? null : ++no })),
    meetings: [{ id: "demo-meeting", title: "6기 12월 정기모임 (송년회)" }, { id: "demo-old", title: "6기 11월 정기모임" }],
    attendees: [
      { name: "김그로", generation: 6, source: "attendance" },
      { name: "이로그", generation: 5, source: "attendance" },
      { name: "박성장", generation: 6, source: "attendance" },
      { name: "미제출", generation: 6, source: "attendance" },
    ],
  };
}
