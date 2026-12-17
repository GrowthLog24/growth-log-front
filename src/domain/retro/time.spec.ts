import { describe, expect, it } from "vitest";
import { formatKstClock, formatKstDeadline, formatRemaining, isValidIso, isoToKstInput, kstInputToIso } from "./time";

describe("kstInputToIso / isoToKstInput", () => {
  it("KST 입력값과 ISO를 서로 바꾼다 (날짜가 넘어가는 경우 포함)", () => {
    expect(kstInputToIso("2026-12-18T23:59")).toBe("2026-12-18T14:59:00.000Z");
    expect(kstInputToIso("2026-12-19T08:00")).toBe("2026-12-18T23:00:00.000Z");
    expect(isoToKstInput("2026-12-18T23:00:00.000Z")).toBe("2026-12-19T08:00");
  });

  it("형식이 틀리면 null", () => {
    expect(kstInputToIso("")).toBeNull();
    expect(kstInputToIso("2026-12-18 23:59")).toBeNull();
  });
});

describe("formatKstDeadline", () => {
  it("월.일(요일) 시:분 (KST)", () => {
    expect(formatKstDeadline("2026-12-18T14:59:00.000Z")).toBe("12.18(금) 23:59");
    expect(formatKstDeadline("2026-12-18T15:30:00.000Z")).toBe("12.19(토) 00:30");
  });
});

describe("formatKstClock", () => {
  it("KST 시:분:초", () => {
    expect(formatKstClock(Date.parse("2026-12-19T05:05:09Z"))).toBe("14:05:09");
  });
});

describe("formatRemaining", () => {
  const min = 60_000;
  it("큰 단위 두 개까지", () => {
    expect(formatRemaining((26 * 60 + 5) * min)).toBe("1일 2시간");
    expect(formatRemaining(48 * 60 * min)).toBe("2일");
    expect(formatRemaining((3 * 60 + 20) * min)).toBe("3시간 20분");
    expect(formatRemaining(120 * min)).toBe("2시간");
    expect(formatRemaining(12 * min + 30_000)).toBe("12분");
  });

  it("경계값", () => {
    expect(formatRemaining(59_999)).toBe("1분 미만");
    expect(formatRemaining(0)).toBe("마감");
    expect(formatRemaining(-1)).toBe("마감");
  });
});

describe("isValidIso", () => {
  it("읽을 수 있는 시각 문자열만 통과", () => {
    expect(isValidIso("2026-12-18T14:59:00.000Z")).toBe(true);
    expect(isValidIso("내일")).toBe(false);
    expect(isValidIso(null)).toBe(false);
  });
});
