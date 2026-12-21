import { describe, expect, it } from "vitest";
import {
  EMPTY_HOME_POPUP,
  HOME_POPUP_BODY_MAX_LENGTH,
  HOME_POPUP_TITLE_MAX_LENGTH,
  canShowHomePopup,
  getHideUntil,
  isAllowedPopupLink,
  isExternalPopupLink,
  isPopupHidden,
  parseHomePopupInput,
} from "./rules";

const valid = {
  enabled: true,
  title: "7기 모집",
  body: "지금 지원하세요",
  buttonText: "지원하기",
  buttonLink: "/recruit",
};

describe("parseHomePopupInput", () => {
  it("올바른 입력은 공백을 다듬어 통과", () => {
    const result = parseHomePopupInput({ ...valid, title: "  7기 모집  " });
    expect(result).toEqual({ ok: true, value: { ...valid, title: "7기 모집" } });
  });

  it("객체가 아니면 실패", () => {
    expect(parseHomePopupInput(null).ok).toBe(false);
    expect(parseHomePopupInput([]).ok).toBe(false);
  });

  it("enabled가 boolean이 아니면 실패", () => {
    expect(parseHomePopupInput({ ...valid, enabled: "true" }).ok).toBe(false);
  });

  it("문자열이 아닌 필드는 실패", () => {
    expect(parseHomePopupInput({ ...valid, title: 1 }).ok).toBe(false);
  });

  it("빠진 문자열 필드는 빈 값으로 처리", () => {
    expect(parseHomePopupInput({ enabled: false })).toEqual({
      ok: true,
      value: EMPTY_HOME_POPUP,
    });
  });

  it("켜져 있는데 제목이 없으면 실패", () => {
    expect(parseHomePopupInput({ ...valid, title: "   " }).ok).toBe(false);
  });

  it("꺼져 있으면 제목이 없어도 저장 가능", () => {
    expect(parseHomePopupInput({ ...valid, enabled: false, title: "" }).ok).toBe(true);
  });

  it("길이 상한 경계", () => {
    const atMax = "가".repeat(HOME_POPUP_TITLE_MAX_LENGTH);
    expect(parseHomePopupInput({ ...valid, title: atMax }).ok).toBe(true);
    expect(parseHomePopupInput({ ...valid, title: `${atMax}가` }).ok).toBe(false);
    expect(
      parseHomePopupInput({ ...valid, body: "가".repeat(HOME_POPUP_BODY_MAX_LENGTH + 1) }).ok
    ).toBe(false);
  });

  it("버튼 문구와 링크는 함께 있어야 함", () => {
    expect(parseHomePopupInput({ ...valid, buttonLink: "" }).ok).toBe(false);
    expect(parseHomePopupInput({ ...valid, buttonText: "" }).ok).toBe(false);
    expect(parseHomePopupInput({ ...valid, buttonText: "", buttonLink: "" }).ok).toBe(true);
  });

  it("허용하지 않는 링크는 실패", () => {
    expect(parseHomePopupInput({ ...valid, buttonLink: "javascript:alert(1)" }).ok).toBe(false);
  });
});

describe("isAllowedPopupLink", () => {
  it("사이트 경로와 http(s) 주소만 허용", () => {
    expect(isAllowedPopupLink("/recruit")).toBe(true);
    expect(isAllowedPopupLink("https://forms.gle/abc")).toBe(true);
    expect(isAllowedPopupLink("http://example.com")).toBe(true);
    expect(isAllowedPopupLink("//evil.com")).toBe(false);
    expect(isAllowedPopupLink("/\\evil.com")).toBe(false);
    expect(isAllowedPopupLink("/\\/evil.com")).toBe(false);
    expect(isAllowedPopupLink("javascript:alert(1)")).toBe(false);
    expect(isAllowedPopupLink("recruit")).toBe(false);
  });
});

describe("isExternalPopupLink", () => {
  it("http(s) 주소만 외부 링크", () => {
    expect(isExternalPopupLink("https://forms.gle/abc")).toBe(true);
    expect(isExternalPopupLink("/recruit")).toBe(false);
  });
});

describe("getHideUntil / isPopupHidden", () => {
  it("다음 날 0시까지 숨김", () => {
    const now = new Date(2026, 11, 21, 15, 30);
    expect(getHideUntil(now)).toBe(new Date(2026, 11, 22).getTime());
  });

  it("월말·연말을 넘어가도 다음 날 0시", () => {
    expect(getHideUntil(new Date(2026, 11, 31, 23, 59))).toBe(new Date(2027, 0, 1).getTime());
  });

  it("숨김 기간 안이면 true, 지나면 false", () => {
    const stored = String(getHideUntil(new Date(2026, 11, 21, 10)));
    expect(isPopupHidden(stored, new Date(2026, 11, 21, 23, 59))).toBe(true);
    expect(isPopupHidden(stored, new Date(2026, 11, 22, 0, 0))).toBe(false);
  });

  it("저장값이 없거나 깨졌으면 false", () => {
    expect(isPopupHidden(null, new Date())).toBe(false);
    expect(isPopupHidden("abc", new Date())).toBe(false);
  });
});

describe("canShowHomePopup", () => {
  it("켜져 있고 제목이 있을 때만 true", () => {
    expect(canShowHomePopup(valid)).toBe(true);
    expect(canShowHomePopup({ ...valid, enabled: false })).toBe(false);
    expect(canShowHomePopup({ ...valid, title: "" })).toBe(false);
    expect(canShowHomePopup(null)).toBe(false);
  });
});
