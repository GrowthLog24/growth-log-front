import { describe, expect, it } from "vitest";
import { DEFAULT_BALANCE_QUESTIONS } from "./questions";
import {
  clampQuestionIndex,
  formatCountdown,
  isMoveAction,
  hasSameQuestionOrder,
  isHostAction,
  isValidHostCode,
  isValidQuestionIndex,
  nextIndex,
  parseBalanceQuestions,
  parseVoteInput,
  percent,
  resolveHostCode,
} from "./rules";

const COUNT = DEFAULT_BALANCE_QUESTIONS.length;
const LAST = COUNT - 1;
const VOTER = "0f8c2a1e-3b4d-4e5f-9a6b-7c8d9e0f1a2b";

describe("isValidQuestionIndex", () => {
  it("0부터 마지막 질문까지 허용", () => {
    expect(isValidQuestionIndex(0, COUNT)).toBe(true);
    expect(isValidQuestionIndex(LAST, COUNT)).toBe(true);
  });

  it("범위 밖·정수 아님·숫자 아님은 거절", () => {
    expect(isValidQuestionIndex(-1, COUNT)).toBe(false);
    expect(isValidQuestionIndex(LAST + 1, COUNT)).toBe(false);
    expect(isValidQuestionIndex(1.5, COUNT)).toBe(false);
    expect(isValidQuestionIndex("1", COUNT)).toBe(false);
  });
});

describe("parseVoteInput", () => {
  it("올바른 투표는 그대로 통과", () => {
    expect(parseVoteInput({ voterId: VOTER, index: 0, choice: "A" })).toEqual({
      ok: true,
      value: { voterId: VOTER, index: 0, choice: "A" },
    });
  });

  it("객체가 아니면 거절", () => {
    expect(parseVoteInput(null).ok).toBe(false);
    expect(parseVoteInput("A").ok).toBe(false);
  });

  it("참가자 ID 형식이 틀리면 거절", () => {
    expect(parseVoteInput({ voterId: "short", index: 0, choice: "A" }).ok).toBe(false);
    expect(parseVoteInput({ voterId: "a/b".repeat(5), index: 0, choice: "A" }).ok).toBe(false);
  });

  it("음수·정수 아닌 번호와 없는 선택지는 거절", () => {
    expect(parseVoteInput({ voterId: VOTER, index: -1, choice: "A" }).ok).toBe(false);
    expect(parseVoteInput({ voterId: VOTER, index: 0.5, choice: "A" }).ok).toBe(false);
    expect(parseVoteInput({ voterId: VOTER, index: 0, choice: "C" }).ok).toBe(false);
  });
});

describe("isHostAction", () => {
  it("이동·타이머 동작만 허용", () => {
    expect(isHostAction("start")).toBe(true);
    expect(isHostAction("extend")).toBe(true);
    expect(isHostAction("stop")).toBe(true);
    expect(isHostAction("next")).toBe(true);
    expect(isHostAction("prev")).toBe(true);
    expect(isHostAction("reset")).toBe(true);
    expect(isHostAction("delete")).toBe(false);
    expect(isHostAction(undefined)).toBe(false);
  });
});

describe("isValidHostCode", () => {
  it("같은 코드만 통과", () => {
    expect(isValidHostCode("tree2026", "tree2026")).toBe(true);
    expect(isValidHostCode("tree2027", "tree2026")).toBe(false);
    expect(isValidHostCode("tree", "tree2026")).toBe(false);
  });

  it("서버에 코드가 없으면 항상 거절", () => {
    expect(isValidHostCode("", undefined)).toBe(false);
    expect(isValidHostCode("", "")).toBe(false);
  });

  it("문자열이 아니면 거절", () => {
    expect(isValidHostCode(1234, "1234")).toBe(false);
  });
});

describe("nextIndex", () => {
  it("다음·이전으로 한 칸씩 옮김", () => {
    expect(nextIndex(0, "next", COUNT)).toBe(1);
    expect(nextIndex(2, "prev", COUNT)).toBe(1);
  });

  it("처음과 끝에서 멈춤", () => {
    expect(nextIndex(0, "prev", COUNT)).toBe(0);
    expect(nextIndex(LAST, "next", COUNT)).toBe(LAST);
  });

  it("reset은 1번 질문으로", () => {
    expect(nextIndex(3, "reset", COUNT)).toBe(0);
  });

  it("질문이 줄어 범위를 벗어난 번호도 안으로 맞춤", () => {
    expect(nextIndex(10, "prev", 3)).toBe(2);
  });
});

describe("resolveHostCode", () => {
  it("어드민 코드가 있으면 우선", () => {
    expect(resolveHostCode(" admin ", "env")).toBe("admin");
  });

  it("어드민 코드가 비면 환경변수", () => {
    expect(resolveHostCode("", "env")).toBe("env");
    expect(resolveHostCode(null, undefined)).toBe("");
  });
});

describe("clampQuestionIndex", () => {
  it("범위 밖 번호를 안으로", () => {
    expect(clampQuestionIndex(5, 3)).toBe(2);
    expect(clampQuestionIndex(-1, 3)).toBe(0);
    expect(clampQuestionIndex(1, 3)).toBe(1);
  });
});

describe("parseBalanceQuestions", () => {
  const q = (id: string) => ({ id, title: " 질문 ", a: " A ", b: "B" });

  it("공백을 지우고 통과", () => {
    expect(parseBalanceQuestions([q("q1")])).toEqual({ ok: true, value: [{ id: "q1", title: "질문", a: "A", b: "B" }] });
  });

  it("빈 목록·빈 칸·중복 ID·잘못된 ID는 거절", () => {
    expect(parseBalanceQuestions([]).ok).toBe(false);
    expect(parseBalanceQuestions([{ ...q("q1"), b: "  " }]).ok).toBe(false);
    expect(parseBalanceQuestions([q("q1"), q("q1")]).ok).toBe(false);
    expect(parseBalanceQuestions([q("q 1")]).ok).toBe(false);
  });

  it("몇 번 질문이 문제인지 알려 줌", () => {
    const result = parseBalanceQuestions([q("q1"), { ...q("q2"), title: "" }]);
    expect(result).toEqual({ ok: false, error: "2번 질문의 빈 칸을 채워 주세요." });
  });

  it("글자 수 한도를 넘으면 거절", () => {
    expect(parseBalanceQuestions([{ ...q("q1"), title: "가".repeat(61) }]).ok).toBe(false);
    expect(parseBalanceQuestions([{ ...q("q1"), a: "가".repeat(41) }]).ok).toBe(false);
  });
});

describe("hasSameQuestionOrder", () => {
  const list = (...ids: string[]) => ids.map((id) => ({ id, title: "t", a: "a", b: "b" }));

  it("문구만 바뀌면 같은 순서", () => {
    expect(hasSameQuestionOrder(list("q1", "q2"), [{ id: "q1", title: "새", a: "a", b: "b" }, ...list("q2")])).toBe(true);
  });

  it("순서·개수가 바뀌면 다름", () => {
    expect(hasSameQuestionOrder(list("q1", "q2"), list("q2", "q1"))).toBe(false);
    expect(hasSameQuestionOrder(list("q1", "q2"), list("q1"))).toBe(false);
  });
});

describe("percent", () => {
  it("표가 없으면 50:50", () => {
    expect(percent({ A: 0, B: 0 })).toEqual({ a: 50, b: 50, total: 0 });
  });

  it("합이 100이 되도록 반올림", () => {
    expect(percent({ A: 1, B: 2 })).toEqual({ a: 33, b: 67, total: 3 });
  });
});

describe("isMoveAction", () => {
  it("질문을 옮기는 동작만 true", () => {
    expect(isMoveAction("next")).toBe(true);
    expect(isMoveAction("reset")).toBe(true);
    expect(isMoveAction("start")).toBe(false);
  });
});

describe("formatCountdown", () => {
  it("분:초, 올림, 음수는 0:00", () => {
    expect(formatCountdown(65_000)).toBe("1:05");
    expect(formatCountdown(59_001)).toBe("1:00");
    expect(formatCountdown(0)).toBe("0:00");
    expect(formatCountdown(-500)).toBe("0:00");
  });
});
