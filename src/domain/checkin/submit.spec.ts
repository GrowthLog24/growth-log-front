import { describe, expect, it } from "vitest";
import { decideCheckin, parseCheckinRequest, DEFAULT_CHECKIN_PLACE } from "./submit";

const GANGNAM = { latitude: 37.5, longitude: 127.05 };
const MAPO = { latitude: 37.55, longitude: 126.95 };
const REQUEST = { meetingId: "m1", memberId: "u1", ...GANGNAM };
const OPEN = { open: true, meetingId: "m1", location: null };

describe("parseCheckinRequest", () => {
  it("올바른 본문을 통과시키고 ID 공백을 제거한다", () => {
    expect(parseCheckinRequest({ ...REQUEST, meetingId: " m1 " })).toEqual(REQUEST);
  });

  it.each([
    null,
    [],
    "x",
    { ...REQUEST, meetingId: "" },
    { ...REQUEST, memberId: 1 },
    { ...REQUEST, latitude: "37.5" },
    { ...REQUEST, longitude: Number.NaN },
    { ...REQUEST, latitude: Number.POSITIVE_INFINITY },
    { ...REQUEST, memberId: "a".repeat(201) },
    { ...REQUEST, memberId: "members/x" },
  ])("형식이 잘못되면 null: %j", (body) => {
    expect(parseCheckinRequest(body)).toBeNull();
  });
});

describe("decideCheckin", () => {
  it("열린 회차, 기록 없음, 강남 안이면 기록", () => {
    expect(decideCheckin({ config: OPEN, request: REQUEST, existingStatus: null })).toEqual({
      kind: "record",
    });
  });

  it("설정이 없거나 닫혔거나 다른 회차면 closed", () => {
    expect(decideCheckin({ config: null, request: REQUEST, existingStatus: null }).kind).toBe("closed");
    expect(
      decideCheckin({ config: { ...OPEN, open: false }, request: REQUEST, existingStatus: null }).kind
    ).toBe("closed");
    expect(
      decideCheckin({ config: { ...OPEN, meetingId: "m2" }, request: REQUEST, existingStatus: null }).kind
    ).toBe("closed");
  });

  it.each(["present", "late"] as const)("이미 %s면 다시 쓰지 않는다", (status) => {
    expect(decideCheckin({ config: OPEN, request: REQUEST, existingStatus: status }).kind).toBe(
      "already-attended"
    );
  });

  it.each(["excused", "absent"] as const)("기존 상태가 %s면 출석으로 기록한다", (status) => {
    expect(decideCheckin({ config: OPEN, request: REQUEST, existingStatus: status }).kind).toBe("record");
  });

  it("기본 장소(강남) 밖이면 out-of-area와 기본 장소 이름", () => {
    expect(
      decideCheckin({ config: OPEN, request: { ...REQUEST, ...MAPO }, existingStatus: null })
    ).toEqual({ kind: "out-of-area", place: DEFAULT_CHECKIN_PLACE });
  });

  it("지정 장소가 있으면 그 반경으로 판정한다", () => {
    const location = { address: "마포", lat: MAPO.latitude, lng: MAPO.longitude, radiusMeters: 300 };
    const config = { ...OPEN, location };
    expect(
      decideCheckin({ config, request: { ...REQUEST, ...MAPO }, existingStatus: null }).kind
    ).toBe("record");
    expect(decideCheckin({ config, request: REQUEST, existingStatus: null })).toEqual({
      kind: "out-of-area",
      place: "마포",
    });
  });
});
