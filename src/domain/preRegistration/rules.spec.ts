import { describe, expect, it } from "vitest";
import {
  PRE_REGISTRATION_FIELD_ID_MAX_LENGTH,
  PRE_REGISTRATION_MAX_FIELDS,
  PRE_REGISTRATION_MAX_GENERATION,
  PRE_REGISTRATION_NAME_MAX_LENGTH,
  PRE_REGISTRATION_VALUE_MAX_LENGTH,
  parsePreRegistrationInput,
} from "./rules";

const VALID = { generation: 7, name: "홍길동", formData: { phone: "010-1234-5678" } };

describe("parsePreRegistrationInput", () => {
  it("올바른 입력은 통과하고 이름 앞뒤 공백을 제거한다", () => {
    expect(parsePreRegistrationInput({ ...VALID, name: "  홍길동 " })).toEqual({
      ok: true,
      value: VALID,
    });
  });

  it("빈 formData도 허용한다", () => {
    expect(parsePreRegistrationInput({ ...VALID, formData: {} }).ok).toBe(true);
  });

  it("정의되지 않은 추가 필드는 저장 값에서 제외한다", () => {
    const result = parsePreRegistrationInput({ ...VALID, seq: 1, submittedAt: "x" });
    expect(result).toEqual({ ok: true, value: VALID });
  });

  it.each([null, undefined, "text", 1, []])("본문이 객체가 아니면 실패: %s", (body) => {
    expect(parsePreRegistrationInput(body).ok).toBe(false);
  });

  it.each([0, -1, 1.5, "7", null, PRE_REGISTRATION_MAX_GENERATION + 1])(
    "generation이 올바르지 않으면 실패: %s",
    (generation) => {
      expect(parsePreRegistrationInput({ ...VALID, generation }).ok).toBe(false);
    }
  );

  it("generation 경계값(1, 최대값)은 통과", () => {
    expect(parsePreRegistrationInput({ ...VALID, generation: 1 }).ok).toBe(true);
    expect(
      parsePreRegistrationInput({ ...VALID, generation: PRE_REGISTRATION_MAX_GENERATION }).ok
    ).toBe(true);
  });

  it.each(["", "   ", 123, null])("name이 비었거나 문자열이 아니면 실패: %s", (name) => {
    expect(parsePreRegistrationInput({ ...VALID, name }).ok).toBe(false);
  });

  it("name 길이 상한", () => {
    const max = "가".repeat(PRE_REGISTRATION_NAME_MAX_LENGTH);
    expect(parsePreRegistrationInput({ ...VALID, name: max }).ok).toBe(true);
    expect(parsePreRegistrationInput({ ...VALID, name: `${max}가` }).ok).toBe(false);
  });

  it.each([null, "x", ["a"]])("formData가 객체가 아니면 실패: %s", (formData) => {
    expect(parsePreRegistrationInput({ ...VALID, formData }).ok).toBe(false);
  });

  it("formData 값이 문자열이 아니면 실패", () => {
    expect(parsePreRegistrationInput({ ...VALID, formData: { a: 1 } }).ok).toBe(false);
    expect(parsePreRegistrationInput({ ...VALID, formData: { a: { b: "c" } } }).ok).toBe(false);
  });

  it("formData 항목 수 상한", () => {
    const build = (count: number) => {
      const data: Record<string, string> = {};
      for (let i = 0; i < count; i++) data[`f${i}`] = "v";
      return data;
    };
    expect(
      parsePreRegistrationInput({ ...VALID, formData: build(PRE_REGISTRATION_MAX_FIELDS) }).ok
    ).toBe(true);
    expect(
      parsePreRegistrationInput({ ...VALID, formData: build(PRE_REGISTRATION_MAX_FIELDS + 1) }).ok
    ).toBe(false);
  });

  it("formData 키·값 길이 상한", () => {
    const longKey = "k".repeat(PRE_REGISTRATION_FIELD_ID_MAX_LENGTH + 1);
    const longValue = "v".repeat(PRE_REGISTRATION_VALUE_MAX_LENGTH + 1);
    const maxValue = "v".repeat(PRE_REGISTRATION_VALUE_MAX_LENGTH);
    expect(parsePreRegistrationInput({ ...VALID, formData: { [longKey]: "v" } }).ok).toBe(false);
    expect(parsePreRegistrationInput({ ...VALID, formData: { a: longValue } }).ok).toBe(false);
    expect(parsePreRegistrationInput({ ...VALID, formData: { a: maxValue } }).ok).toBe(true);
  });
});
