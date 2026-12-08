import { describe, expect, it } from "vitest";
import { Timestamp } from "firebase/firestore";
import { toActionPayload } from "./actionPayload";

describe("toActionPayload", () => {
  it("최상위 Timestamp 필드를 Date로 바꾼다", () => {
    const result = toActionPayload({ title: "a", publishedAt: Timestamp.fromMillis(1000) });
    expect(result).toEqual({ title: "a", publishedAt: new Date(1000) });
    expect(result.publishedAt).toBeInstanceOf(Date);
  });

  it("중첩 객체와 배열 안의 Timestamp도 바꾼다", () => {
    const result = toActionPayload({
      items: [{ at: Timestamp.fromMillis(1) }, { at: Timestamp.fromMillis(2) }],
      nested: { deep: { at: Timestamp.fromMillis(3) } },
    });
    expect(result.items[0].at).toEqual(new Date(1));
    expect(result.items[1].at).toEqual(new Date(2));
    expect(result.nested.deep.at).toEqual(new Date(3));
  });

  it("원시값·null·undefined·Date는 그대로 유지한다", () => {
    const date = new Date(5);
    expect(toActionPayload({ a: 1, b: "s", c: null, d: undefined, e: true, f: date })).toEqual({
      a: 1,
      b: "s",
      c: null,
      d: undefined,
      e: true,
      f: date,
    });
  });

  it("원본 값을 변경하지 않는다", () => {
    const original = { at: Timestamp.fromMillis(1), list: [Timestamp.fromMillis(2)] };
    toActionPayload(original);
    expect(original.at).toBeInstanceOf(Timestamp);
    expect(original.list[0]).toBeInstanceOf(Timestamp);
  });
});
