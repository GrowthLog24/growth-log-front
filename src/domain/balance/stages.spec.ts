import { describe, expect, it } from "vitest";
import {
  applyStageAction,
  BALANCE_STAGES,
  BALANCE_TIMER_IDLE,
  balancePhase,
  defaultStageSecs,
  isVotingOpen,
  parseStageSecs,
  totalStageSec,
} from "./stages";

const LAST = BALANCE_STAGES.length - 1;
const SECS = defaultStageSecs();
const now = 1_000_000;

describe("기본 단계", () => {
  it("작전 타임 1분 → A·B 발언 1분 → A·B 반박 30초, 합계 4분", () => {
    expect(BALANCE_STAGES.map((s) => s.label)).toEqual(["작전 타임", "A팀 발언", "B팀 발언", "A팀 반박", "B팀 반박"]);
    expect(SECS).toEqual([60, 60, 60, 30, 30]);
    expect(totalStageSec(SECS)).toBe(240);
  });
});

describe("balancePhase", () => {
  it("시작 전", () => {
    expect(balancePhase(BALANCE_TIMER_IDLE, now)).toBe("ready");
  });

  it("단계 진행 중", () => {
    expect(balancePhase({ stage: 1, endsAt: now + 1 }, now)).toBe("running");
  });

  it("중간 단계가 끝나면 다음 단계를 기다림", () => {
    expect(balancePhase({ stage: 1, endsAt: now }, now)).toBe("between");
  });

  it("마지막 단계가 끝나면 토론 종료", () => {
    expect(balancePhase({ stage: LAST, endsAt: now - 1 }, now)).toBe("finished");
  });
});

describe("isVotingOpen", () => {
  it("토론이 끝날 때만 막음", () => {
    expect(isVotingOpen("ready")).toBe(true);
    expect(isVotingOpen("running")).toBe(true);
    expect(isVotingOpen("between")).toBe(true);
    expect(isVotingOpen("finished")).toBe(false);
  });
});

describe("applyStageAction", () => {
  it("start: 시작 전이면 첫 단계(작전 타임)", () => {
    expect(applyStageAction(BALANCE_TIMER_IDLE, "start", now, SECS)).toEqual({ stage: 0, endsAt: now + 60_000 });
  });

  it("start: 단계가 끝났으면 다음 단계, 그 단계 시간으로", () => {
    expect(applyStageAction({ stage: 2, endsAt: now - 1 }, "start", now, SECS)).toEqual({ stage: 3, endsAt: now + 30_000 });
  });

  it("start: 진행 중이면 무시 (실수로 건너뛰지 않게)", () => {
    expect(applyStageAction({ stage: 1, endsAt: now + 5_000 }, "start", now, SECS)).toBeNull();
  });

  it("start: 마지막 단계 뒤면 무시", () => {
    expect(applyStageAction({ stage: LAST, endsAt: now - 1 }, "start", now, SECS)).toBeNull();
  });

  it("extend: 남은 시간에 30초를 더함", () => {
    expect(applyStageAction({ stage: 1, endsAt: now + 10_000 }, "extend", now, SECS)).toEqual({ stage: 1, endsAt: now + 40_000 });
  });

  it("extend: 끝난 단계면 지금부터 30초 (마지막 단계면 투표가 다시 열림)", () => {
    const next = applyStageAction({ stage: LAST, endsAt: now - 5_000 }, "extend", now, SECS);
    expect(next).toEqual({ stage: LAST, endsAt: now + 30_000 });
    expect(balancePhase(next!, now)).toBe("running");
  });

  it("extend·stop: 시작 전이면 무시", () => {
    expect(applyStageAction(BALANCE_TIMER_IDLE, "extend", now, SECS)).toBeNull();
    expect(applyStageAction(BALANCE_TIMER_IDLE, "stop", now, SECS)).toBeNull();
  });

  it("stop: 진행 중인 단계를 지금 끝냄, 이미 끝났으면 무시", () => {
    expect(applyStageAction({ stage: 2, endsAt: now + 9_000 }, "stop", now, SECS)).toEqual({ stage: 2, endsAt: now });
    expect(applyStageAction({ stage: 2, endsAt: now - 1 }, "stop", now, SECS)).toBeNull();
  });
});

describe("parseStageSecs", () => {
  it("단계 수만큼 10~600초 정수면 통과", () => {
    expect(parseStageSecs([60, 60, 60, 30, 30])).toEqual({ ok: true, value: [60, 60, 60, 30, 30] });
  });

  it("개수가 다르거나 범위 밖·정수 아님은 거절", () => {
    expect(parseStageSecs([60, 60]).ok).toBe(false);
    expect(parseStageSecs([60, 60, 60, 30, 5]).ok).toBe(false);
    expect(parseStageSecs([60, 60, 60, 30, 601]).ok).toBe(false);
    expect(parseStageSecs([60, 60, 60, 30, 30.5]).ok).toBe(false);
    expect(parseStageSecs("60").ok).toBe(false);
  });

  it("어느 단계가 문제인지 알려 줌", () => {
    expect(parseStageSecs([60, 5, 60, 30, 30])).toEqual({
      ok: false,
      error: "A팀 발언 시간은 10~600초 사이 정수로 넣어 주세요.",
    });
  });
});
