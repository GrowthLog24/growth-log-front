import { describe, it, expect } from "vitest";
import type { Member } from "@/domain/entities";
import { groupSelectableMembers } from "./selectableMembers";

function makeMember(
  id: string,
  memberName: string,
  generation: number,
  isActive = true
): Member {
  return {
    id,
    memberName,
    generation,
    memberType: generation < 6 ? "정회원" : "신입회원",
    isActive,
    createdAt: {} as Member["createdAt"],
    updatedAt: {} as Member["updatedAt"],
  };
}

describe("groupSelectableMembers", () => {
  const MEMBERS: readonly Member[] = [
    makeMember("m1", "황지현", 6),
    makeMember("m2", "박진영", 6),
    makeMember("m3", "이황수", 5),
    makeMember("m4", "김노석", 3),
    makeMember("m5", "부혜선", 5),
    makeMember("m6", "비활성회원", 6, false),
    makeMember("m7", "탈퇴정회원", 4, false),
  ];

  it("활동 기수 회원과 이전 기수 정회원을 분리하고 비활성 회원을 제외한다", () => {
    const result = groupSelectableMembers(MEMBERS, 6);

    expect(result.currentGenMembers.map((m) => m.memberName)).toEqual([
      "박진영",
      "황지현",
    ]);
    expect(
      result.otherGenMembers.map((m) => `${m.memberName}(${m.generation}기)`)
    ).toEqual(["부혜선(5기)", "이황수(5기)", "김노석(3기)"]);
    expect(result.allSelectableMembers).toHaveLength(5);
  });

  it("다른 기수에 해당하는 활동 기수를 선택해도 모든 활성 회원이 유지된다", () => {
    const result = groupSelectableMembers(MEMBERS, 5);

    expect(result.currentGenMembers.map((m) => m.memberName)).toEqual([
      "부혜선",
      "이황수",
    ]);
    expect(
      result.otherGenMembers.map((m) => `${m.memberName}(${m.generation}기)`)
    ).toEqual(["박진영(6기)", "황지현(6기)", "김노석(3기)"]);
  });

  it("입력 배열을 변경하지 않는다", () => {
    const copy = [...MEMBERS];
    groupSelectableMembers(copy, 6);
    expect(copy.map((m) => m.id)).toEqual(MEMBERS.map((m) => m.id));
  });
});
