import { describe, expect, it } from "vitest";
import { isAdminAccountRole, isValidEmail, normalizeEmail } from "./adminAccounts";

describe("normalizeEmail", () => {
  it("앞뒤 공백을 지우고 소문자로 바꾼다", () => {
    expect(normalizeEmail("  Foo.Bar@Gmail.COM ")).toBe("foo.bar@gmail.com");
  });
});

describe("isValidEmail", () => {
  it.each(["foo@gmail.com", "a.b+c@growthlog.co.kr"])("%s 는 올바른 형식", (email) => {
    expect(isValidEmail(email)).toBe(true);
  });

  it.each(["", "foo", "foo@", "@gmail.com", "foo@gmail", "foo bar@gmail.com", "a/b@gmail.com"])(
    "%s 는 잘못된 형식",
    (email) => {
      expect(isValidEmail(email)).toBe(false);
    }
  );

  it("254자를 넘으면 거부한다", () => {
    expect(isValidEmail(`${"a".repeat(250)}@g.com`)).toBe(false);
  });
});

describe("isAdminAccountRole", () => {
  it("admin과 editor만 허용한다", () => {
    expect(isAdminAccountRole("admin")).toBe(true);
    expect(isAdminAccountRole("editor")).toBe(true);
    expect(isAdminAccountRole("viewer")).toBe(false);
    expect(isAdminAccountRole("owner")).toBe(false);
    expect(isAdminAccountRole(undefined)).toBe(false);
  });
});
