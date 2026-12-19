import { describe, expect, it } from "vitest";
import { layoutOrnaments } from "./treeLayout";

describe("layoutOrnaments", () => {
  it("개수가 늘어도 앞 자리들은 그대로 (새 회고가 들어와도 오너먼트가 움직이지 않음)", () => {
    const small = layoutOrnaments(10);
    const large = layoutOrnaments(40);
    expect(large.slice(0, small.length)).toEqual(small);
  });

  it("같은 개수면 항상 같은 자리", () => {
    expect(layoutOrnaments(25)).toEqual(layoutOrnaments(25));
  });
});
