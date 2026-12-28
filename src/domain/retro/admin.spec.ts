import { describe, expect, it } from "vitest";
import {
  DEFAULT_RETRO_SETTINGS,
  DEFAULT_RETRO_VIEW_UNTIL,
  checkRetroSubmissions,
  checkRetroSubmitGate,
  isDeadlinePassed,
  isRetroViewOpen,
  mergeParticipants,
  parseParticipantText,
  participantKey,
  toRetroSettings,
  type RetroParticipant,
} from "./admin";

const settings = { ...DEFAULT_RETRO_SETTINGS, submitCode: "Tree2026" };
const NOW = Date.parse("2026-12-18T10:00:00Z");
const DEADLINE = "2026-12-18T14:59:00.000Z";

describe("checkRetroSubmitGate", () => {
  it("설정이 있으면 설정 코드로 확인한다 (대소문자·공백 무시)", () => {
    expect(checkRetroSubmitGate(settings, "env", " tree2026 ", NOW)).toEqual({ ok: true });
    expect(checkRetroSubmitGate(settings, "env", "env", NOW)).toEqual({ ok: false, reason: "code" });
  });

  it("제출을 닫으면 코드가 맞아도 막는다", () => {
    expect(checkRetroSubmitGate({ ...settings, accepting: false }, undefined, "tree2026", NOW)).toEqual({ ok: false, reason: "closed" });
  });

  it("설정 코드가 비어 있으면 받지 않는다", () => {
    expect(checkRetroSubmitGate({ ...settings, submitCode: "" }, "env", "", NOW).ok).toBe(false);
  });

  it("마감 시각이 지나면 deadline, 그 순간까지는 받는다", () => {
    const withDeadline = { ...settings, deadline: DEADLINE };
    expect(checkRetroSubmitGate(withDeadline, undefined, "tree2026", Date.parse(DEADLINE))).toEqual({ ok: true });
    expect(checkRetroSubmitGate(withDeadline, undefined, "tree2026", Date.parse(DEADLINE) + 1)).toEqual({ ok: false, reason: "deadline" });
  });

  it("설정이 없으면 환경변수 코드로 확인하고, 그것도 없으면 막는다", () => {
    expect(checkRetroSubmitGate(null, "env", "ENV", NOW)).toEqual({ ok: true });
    expect(checkRetroSubmitGate(null, undefined, "x", NOW)).toEqual({ ok: false, reason: "code" });
  });
});

describe("isDeadlinePassed", () => {
  it("마감이 없으면 안 지난 것", () => {
    expect(isDeadlinePassed(null, NOW)).toBe(false);
    expect(isDeadlinePassed(DEADLINE, NOW)).toBe(false);
    expect(isDeadlinePassed(DEADLINE, Date.parse(DEADLINE) + 1000)).toBe(true);
  });
});

describe("toRetroSettings", () => {
  it("깨진 값은 기본값으로 채운다", () => {
    expect(toRetroSettings(null)).toEqual(DEFAULT_RETRO_SETTINGS);
    expect(toRetroSettings({ accepting: "yes", meetingId: "", submitCode: 3, deadline: "내일" })).toEqual(DEFAULT_RETRO_SETTINGS);
  });

  it("저장한 값을 그대로 읽는다", () => {
    const saved = { accepting: false, submitCode: "a", deadline: DEADLINE, meetingId: "m1", participantText: "김그로 6", viewUntil: DEADLINE };
    expect(toRetroSettings(saved)).toEqual(saved);
  });

  it("다시 보기 기한이 없던 예전 설정은 기본 기한(2027.01.31 23:59), null은 기한 없음", () => {
    expect(toRetroSettings({ accepting: true }).viewUntil).toBe(DEFAULT_RETRO_VIEW_UNTIL);
    expect(toRetroSettings({ viewUntil: "내일" }).viewUntil).toBe(DEFAULT_RETRO_VIEW_UNTIL);
    expect(toRetroSettings({ viewUntil: null }).viewUntil).toBeNull();
  });
});

describe("isRetroViewOpen", () => {
  it("기한 그 순간까지 열고, 지나면 닫는다", () => {
    const until = Date.parse(DEFAULT_RETRO_VIEW_UNTIL);
    expect(isRetroViewOpen(DEFAULT_RETRO_VIEW_UNTIL, until)).toBe(true);
    expect(isRetroViewOpen(DEFAULT_RETRO_VIEW_UNTIL, until + 1)).toBe(false);
  });

  it("기본 기한은 한국 시간 2027.01.31 23:59", () => {
    expect(new Date(DEFAULT_RETRO_VIEW_UNTIL).toLocaleString("sv-SE", { timeZone: "Asia/Seoul" })).toBe("2027-01-31 23:59:00");
  });

  it("기한이 없으면 항상 연다", () => {
    expect(isRetroViewOpen(null, Date.parse("2030-01-01T00:00:00Z"))).toBe(true);
  });
});

describe("parseParticipantText", () => {
  it("이름 뒤 기수를 여러 모양으로 받는다", () => {
    const text = "김그로 6\n이로그, 5기\n박성장\t6\n최회고(5기)\n\n  정트리  ";
    expect(parseParticipantText(text).map(({ name, generation }) => [name, generation])).toEqual([
      ["김그로", 6],
      ["이로그", 5],
      ["박성장", 6],
      ["최회고", 5],
      ["정트리", null],
    ]);
  });

  it("빈 글이면 빈 배열", () => {
    expect(parseParticipantText(" \n ")).toEqual([]);
  });

  it("숫자만 있는 줄은 이름으로 본다", () => {
    expect(parseParticipantText("6")).toEqual([{ name: "6", generation: null, source: "pasted" }]);
  });
});

describe("participantKey", () => {
  it("공백·대소문자·붙인 기수를 무시한다", () => {
    expect(participantKey("김 그로 (6기)")).toBe(participantKey("김그로"));
    expect(participantKey("김그로 6기")).toBe("김그로");
    expect(participantKey("Soo")).toBe(participantKey("soo"));
  });
});

const attendee = (name: string, generation: number | null): RetroParticipant => ({ name, generation, source: "attendance" });
const pasted = (name: string, generation: number | null): RetroParticipant => ({ name, generation, source: "pasted" });

describe("mergeParticipants", () => {
  it("같은 이름은 한 명으로, 출결 쪽을 남기고 빈 기수는 채운다", () => {
    const merged = mergeParticipants([attendee("김그로", null), attendee("이로그", 5)], [pasted("김 그로", 6), pasted("박성장", 6)]);
    expect(merged).toEqual([attendee("이로그", 5), attendee("김그로", 6), pasted("박성장", 6)]);
  });
});

describe("checkRetroSubmissions", () => {
  it("명단과 제출을 이름으로 맞추고, 명단에 없는 제출은 따로 모은다", () => {
    const participants = [attendee("김그로", 6), pasted("이로그", 5)];
    const result = checkRetroSubmissions(participants, [
      { id: "r1", name: "김그로(6기)" },
      { id: "r2", name: "박모름" },
    ]);
    expect(result.rows).toEqual([
      { participant: participants[0], retroId: "r1" },
      { participant: participants[1], retroId: null },
    ]);
    expect(result.unmatched).toEqual([{ id: "r2", name: "박모름" }]);
  });
});
