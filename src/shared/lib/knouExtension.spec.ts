import { describe, expect, it } from "vitest";
import type { PromotionBoard } from "@/domain/entities";
import {
  pendingRecords,
  shouldWatchJob,
  splitBoardsForJob,
  toKstDate,
  type KnouBoardJobItem,
  type KnouJob,
} from "./knouExtension";

function item(overrides: Partial<KnouBoardJobItem> = {}): KnouBoardJobItem {
  return {
    boardId: "department-1",
    name: "국어국문학과",
    boardUrl: "https://korean.knou.ac.kr/korean/5323/subview.do",
    regionName: "",
    status: "waiting",
    message: "",
    postUrl: "",
    submittedAt: "",
    recorded: false,
    tabId: null,
    log: [],
    ...overrides,
  };
}

function job(boards: KnouBoardJobItem[], status: KnouJob["status"] = "done"): KnouJob {
  return {
    id: "job-1",
    kind: "post",
    createdAt: "",
    status,
    cancelRequested: false,
    autoSubmit: true,
    campaignId: "7-recruit",
    campaignLabel: "7기 신입 모집",
    round: 1,
    title: "제목",
    boards,
  };
}

describe("toKstDate", () => {
  it("UTC 저녁은 한국 날짜로 다음 날", () => {
    expect(toKstDate("2026-12-22T16:30:00.000Z")).toBe("2026-12-23");
    expect(toKstDate("2026-12-22T14:59:59.000Z")).toBe("2026-12-22");
  });

  it("빈 값·잘못된 값은 빈 문자열", () => {
    expect(toKstDate("")).toBe("");
    expect(toKstDate("not a date")).toBe("");
  });
});

describe("pendingRecords", () => {
  it("등록 완료이면서 아직 기록하지 않은 것만", () => {
    const result = pendingRecords(
      job([
        item({ boardId: "a", status: "submitted" }),
        item({ boardId: "b", status: "submitted", recorded: true }),
        item({ boardId: "c", status: "failed" }),
        item({ boardId: "d", status: "filled" }),
      ]),
    );
    expect(result.map((board) => board.boardId)).toEqual(["a"]);
  });

  it("1페이지 확인 작업은 확인 완료가 대상", () => {
    const check = { ...job([item({ boardId: "a", status: "checked" }), item({ boardId: "b", status: "failed" })]), kind: "check" as const };
    expect(pendingRecords(check).map((board) => board.boardId)).toEqual(["a"]);
  });

  it("작업이 없으면 빈 배열", () => {
    expect(pendingRecords(null)).toEqual([]);
  });
});

describe("shouldWatchJob", () => {
  it("진행·일시정지 중이면 지켜봄", () => {
    expect(shouldWatchJob(job([], "running"))).toBe(true);
    expect(shouldWatchJob(job([], "paused"))).toBe(true);
  });

  it("끝났어도 사람이 등록할 탭이 남았거나 기록할 결과가 있으면 지켜봄", () => {
    expect(shouldWatchJob(job([item({ status: "filled" })]))).toBe(true);
    expect(shouldWatchJob(job([item({ status: "submitted" })]))).toBe(true);
  });

  it("모두 끝나고 기록도 끝났으면 멈춤", () => {
    expect(shouldWatchJob(job([item({ status: "submitted", recorded: true }), item({ status: "failed" })]))).toBe(false);
    expect(shouldWatchJob(null)).toBe(false);
  });
});

describe("splitBoardsForJob", () => {
  const base: PromotionBoard = {
    id: "department-1",
    group: "",
    name: "국어국문학과",
    type: "학과",
    firstPageStatus: "X",
    boardName: "",
    status: "준비됨",
    homepageUrl: "",
    boardUrl: "https://korean.knou.ac.kr/korean/5323/subview.do",
    lastChecked: "",
    note: "",
    totalPosts: null,
    postings: [],
  };

  it("주소 없는 곳·같은 차수 기록이 있는 곳은 건너뛰고, 지역대학은 지역 이름을 붙임", () => {
    const result = splitBoardsForJob(
      [
        base,
        { ...base, id: "department-2", name: "영어영문학과", boardUrl: "" },
        {
          ...base,
          id: "department-3",
          name: "법학과",
          postings: [{ round: 2, postedAt: "2026-12-22", title: "", postUrl: "", count: null }],
        },
        {
          ...base,
          id: "regional-1",
          name: "부산지역대학",
          type: "지역대학",
          postings: [{ round: 1, postedAt: "2026-12-22", title: "", postUrl: "", count: null }],
        },
      ],
      2,
    );
    expect(result.targets).toEqual([
      { boardId: "department-1", name: "국어국문학과", boardUrl: base.boardUrl, regionName: "" },
      { boardId: "regional-1", name: "부산지역대학", boardUrl: base.boardUrl, regionName: "부산지역대학" },
    ]);
    expect(result.alreadyPosted).toEqual(["법학과"]);
    expect(result.noLink).toEqual(["영어영문학과"]);
  });
});
