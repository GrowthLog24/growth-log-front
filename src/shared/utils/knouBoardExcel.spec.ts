import { describe, expect, it } from "vitest";
import type { PromotionBoardSnapshot } from "@/domain/entities";
import { knouBoardRows } from "./knouBoardExcel";

const base: PromotionBoardSnapshot = {
  source: "firestore",
  sourceLabel: "Firestore",
  syncedAt: "",
  postRounds: [],
  boards: [],
};

describe("knouBoardRows", () => {
  it("게시판이 없으면 헤더만", () => {
    const rows = knouBoardRows(base);
    expect(rows).toHaveLength(1);
    expect(rows[0][0]).toBe("번호");
  });

  it("회차마다 4칸씩 붙이고, 기록 없는 회차는 빈 칸", () => {
    const rows = knouBoardRows({
      ...base,
      postRounds: [1, 2],
      boards: [
        {
          id: "department-1",
          group: "인문과학대학",
          name: "국어국문학과",
          type: "학과",
          firstPageStatus: "X",
          boardName: "학생게시판",
          status: "준비됨",
          homepageUrl: "",
          boardUrl: "https://korean.knou.ac.kr/",
          lastChecked: "",
          note: "",
          totalPosts: null,
          postings: [{ round: 1, postedAt: "2026-07-22", title: "홍보", postUrl: "https://korean.knou.ac.kr/a", count: 3 }],
        },
      ],
    });

    expect(rows[0].slice(-8)).toEqual([
      "1차 게시", "1차 게시 제목", "1차 링크", "1차 조회수",
      "2차 게시", "2차 게시 제목", "2차 링크", "2차 조회수",
    ]);
    expect(rows[1][0]).toBe(1);
    expect(rows[1].slice(-8)).toEqual(["2026-07-22", "홍보", "https://korean.knou.ac.kr/a", 3, "", "", "", null]);
  });
});
