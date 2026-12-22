import { describe, expect, it } from "vitest";
import type { PromotionBoard } from "@/domain/entities";
import {
  buildBoardSnapshot,
  campaignDocId,
  campaignLabel,
  isKnouUrl,
  knouArticleNo,
  parseCampaignInput,
  parseListedPosts,
  parseBoardInput,
  parsePostingInput,
  postingDocId,
  reconcilePostings,
  sortCampaigns,
  splitBoardsForStorage,
  type KnouCampaign,
} from "./records";

const CAMPAIGN = "6-recruit";

function board(overrides: Partial<PromotionBoard> = {}): PromotionBoard {
  return {
    id: "department-1",
    group: "인문과학대학",
    name: "국어국문학과",
    type: "학과",
    firstPageStatus: "X",
    boardName: "학생게시판",
    status: "준비됨",
    homepageUrl: "https://korean.knou.ac.kr/",
    boardUrl: "https://korean.knou.ac.kr/korean/5323/subview.do",
    lastChecked: "2026-07-22",
    note: "",
    totalPosts: 323,
    postings: [],
    ...overrides,
  };
}

const validBoardInput = {
  type: "지역대학",
  group: "지역대학",
  name: "부산지역대학",
  boardName: "자유게시판",
  status: "준비됨",
  firstPageStatus: "X",
  homepageUrl: "",
  boardUrl: "https://busan.knou.ac.kr/busan/1/subview.do",
  lastChecked: "",
  note: "",
  totalPosts: "",
};

describe("isKnouUrl", () => {
  it("방송대 https 주소만 허용", () => {
    expect(isKnouUrl("https://knou.ac.kr/")).toBe(true);
    expect(isKnouUrl("https://korean.knou.ac.kr/x")).toBe(true);
    expect(isKnouUrl("http://korean.knou.ac.kr/x")).toBe(false);
    expect(isKnouUrl("https://evilknou.ac.kr/")).toBe(false);
    expect(isKnouUrl("https://knou.ac.kr.evil.com/")).toBe(false);
    expect(isKnouUrl("not a url")).toBe(false);
    expect(isKnouUrl(undefined)).toBe(false);
  });
});

describe("splitBoardsForStorage", () => {
  it("빈 목록 처리", () => {
    expect(splitBoardsForStorage([], CAMPAIGN)).toEqual({
      boards: [],
      postings: [],
    });
  });

  it("내용 없는 회차는 저장하지 않고, 시트 순서대로 정렬 순서를 매김", () => {
    const result = splitBoardsForStorage(
      [
        board({
          postings: [
            {
              round: 1,
              postedAt: "2026-07-22",
              title: "1차",
              postUrl: "https://korean.knou.ac.kr/a",
              count: 3,
            },
            { round: 2, postedAt: "", title: "", postUrl: "", count: null },
          ],
        }),
        board({ id: "regional-1", type: "지역대학", name: "서울지역대학" }),
      ],
      CAMPAIGN,
    );

    expect(result.boards.map((item) => [item.id, item.data.sortOrder])).toEqual(
      [
        ["department-1", 10],
        ["regional-1", 20],
      ],
    );
    expect(result.postings).toEqual([
      {
        id: "department-1_6-recruit_r1",
        data: {
          boardId: "department-1",
          campaignId: CAMPAIGN,
          round: 1,
          postedAt: "2026-07-22",
          title: "1차",
          postUrl: "https://korean.knou.ac.kr/a",
          count: 3,
        },
      },
    ]);
  });

  it("소계만 있는 회차도 기록으로 남김", () => {
    const result = splitBoardsForStorage(
      [
        board({
          postings: [
            { round: 4, postedAt: "", title: "", postUrl: "", count: 0 },
          ],
        }),
      ],
      CAMPAIGN,
    );
    expect(result.postings.map((item) => item.id)).toEqual([
      "department-1_6-recruit_r4",
    ]);
  });
});

describe("buildBoardSnapshot", () => {
  it("문서가 없으면 빈 스냅샷", () => {
    const snapshot = buildBoardSnapshot([], [], "2026-12-22T00:00:00.000Z");
    expect(snapshot).toMatchObject({
      source: "firestore",
      postRounds: [],
      boards: [],
    });
  });

  it("split 결과를 다시 합치면 원래 게시판과 같음 (기록 없는 회차는 빈 칸)", () => {
    const original = [
      board({
        postings: [
          {
            round: 1,
            postedAt: "2026-07-22",
            title: "1차",
            postUrl: "https://korean.knou.ac.kr/a",
            count: 3,
          },
          {
            round: 3,
            postedAt: "2026-08-03",
            title: "3차",
            postUrl: "",
            count: null,
          },
        ],
      }),
      board({ id: "department-2", name: "영어영문학과", postings: [] }),
    ];
    const { boards, postings } = splitBoardsForStorage(original, CAMPAIGN);
    const snapshot = buildBoardSnapshot(boards, postings, "t");

    expect(snapshot.postRounds).toEqual([1, 3]);
    // 총 조회수는 차수별 조회수의 합
    expect(snapshot.boards[0]).toEqual({ ...original[0], totalPosts: 3 });
    expect(snapshot.boards[1].totalPosts).toBeNull();
    expect(snapshot.boards[1].postings).toEqual([
      { round: 1, postedAt: "", title: "", postUrl: "", count: null },
      { round: 3, postedAt: "", title: "", postUrl: "", count: null },
    ]);
  });

  it("정렬 순서가 같으면 ID 순", () => {
    const { boards } = splitBoardsForStorage(
      [board({ id: "b" }), board({ id: "a" })],
      CAMPAIGN,
    );
    const same = boards.map((item) => ({
      ...item,
      data: { ...item.data, sortOrder: 1 },
    }));
    expect(
      buildBoardSnapshot(same, [], "t").boards.map((item) => item.id),
    ).toEqual(["a", "b"]);
  });
});

describe("postingDocId", () => {
  it("게시판 ID·홍보 묶음·차수로 ID 생성", () => {
    expect(postingDocId("regional-3", "7-event", 12)).toBe(
      "regional-3_7-event_r12",
    );
  });
});

describe("홍보 묶음", () => {
  it("같은 기수·종류는 같은 ID", () => {
    expect(
      campaignDocId({ cohort: 6, kind: "신입 모집", kindDetail: "" }),
    ).toBe("6-recruit");
    expect(campaignDocId({ cohort: 7, kind: "행사", kindDetail: "" })).toBe(
      "7-event",
    );
    expect(
      campaignDocId({
        cohort: 7,
        kind: "기타",
        kindDetail: " 그로스톡 / 2회 ",
      }),
    ).toBe("7-other-그로스톡-2회");
  });

  it("이름은 기타면 설명을 씀", () => {
    expect(
      campaignLabel({ cohort: 6, kind: "신입 모집", kindDetail: "" }),
    ).toBe("6기 신입 모집");
    expect(
      campaignLabel({ cohort: 7, kind: "기타", kindDetail: "그로스톡" }),
    ).toBe("7기 그로스톡");
  });

  it("최신 기수가 먼저, 같은 기수는 종류 순서", () => {
    const make = (
      cohort: number,
      kind: KnouCampaign["kind"],
    ): KnouCampaign => ({
      id: `${cohort}-${kind}`,
      cohort,
      kind,
      kindDetail: kind === "기타" ? "x" : "",
      label: `${cohort} ${kind}`,
    });
    const sorted = sortCampaigns([
      make(6, "신입 모집"),
      make(7, "행사"),
      make(7, "신입 모집"),
    ]);
    expect(sorted.map((item) => item.id)).toEqual([
      "7-신입 모집",
      "7-행사",
      "6-신입 모집",
    ]);
  });

  it("입력 검증", () => {
    expect(
      parseCampaignInput({ cohort: "7", kind: "행사", kindDetail: "무시됨" }),
    ).toEqual({
      cohort: 7,
      kind: "행사",
      kindDetail: "",
    });
    expect(() => parseCampaignInput({ cohort: 0, kind: "행사" })).toThrow(
      "기수",
    );
    expect(() => parseCampaignInput({ cohort: 1.5, kind: "행사" })).toThrow(
      "기수",
    );
    expect(() => parseCampaignInput({ cohort: 7, kind: "졸업" })).toThrow(
      "홍보 종류",
    );
    expect(() =>
      parseCampaignInput({ cohort: 7, kind: "기타", kindDetail: " " }),
    ).toThrow("적어 주세요");
  });
});

describe("parseBoardInput", () => {
  it("올바른 입력은 공백을 정리하고 총계 빈 값은 null", () => {
    const result = parseBoardInput({
      ...validBoardInput,
      name: "  부산지역대학 ",
    });
    expect(result.name).toBe("부산지역대학");
    expect(result.totalPosts).toBeNull();
    expect(result).not.toHaveProperty("sortOrder");
  });

  it("이름이 비면 에러", () => {
    expect(() => parseBoardInput({ ...validBoardInput, name: " " })).toThrow(
      "게시판 이름",
    );
  });

  it("허용되지 않은 구분·상태는 에러", () => {
    expect(() => parseBoardInput({ ...validBoardInput, type: "기타" })).toThrow(
      "구분",
    );
    expect(() =>
      parseBoardInput({ ...validBoardInput, status: "완료" }),
    ).toThrow("확인 상태");
  });

  it("방송대가 아닌 게시판 링크는 에러", () => {
    expect(() =>
      parseBoardInput({ ...validBoardInput, boardUrl: "https://example.com" }),
    ).toThrow("게시판 링크");
  });

  it("객체가 아니면 에러", () => {
    expect(() => parseBoardInput(null)).toThrow();
    expect(() => parseBoardInput([])).toThrow();
  });
});

describe("parsePostingInput", () => {
  const valid = {
    boardId: "department-1",
    campaignId: CAMPAIGN,
    round: 8,
    postedAt: "2026-12-22",
    title: "8차 홍보",
    postUrl: "https://korean.knou.ac.kr/bbs/korean/2185/1/artclView.do",
    count: "",
  };

  it("올바른 입력", () => {
    expect(parsePostingInput(valid)).toEqual({ ...valid, count: null });
  });

  it("회차 경계값", () => {
    expect(() => parsePostingInput({ ...valid, round: 0 })).toThrow("회차");
    expect(() => parsePostingInput({ ...valid, round: 1.5 })).toThrow("회차");
    expect(() => parsePostingInput({ ...valid, round: 1000 })).toThrow("회차");
    expect(parsePostingInput({ ...valid, round: 1 }).round).toBe(1);
  });

  it("날짜 형식이 다르면 에러", () => {
    expect(() =>
      parsePostingInput({ ...valid, postedAt: "2026.12.22" }),
    ).toThrow("게시일");
  });

  it("다른 경로를 가리키는 게시판 ID는 에러", () => {
    expect(() => parsePostingInput({ ...valid, boardId: "a/b" })).toThrow(
      "게시판 ID",
    );
  });

  it("홍보 묶음 ID가 없으면 에러", () => {
    expect(() => parsePostingInput({ ...valid, campaignId: "" })).toThrow(
      "홍보 묶음",
    );
  });

  it("음수 소계는 에러", () => {
    expect(() => parsePostingInput({ ...valid, count: -1 })).toThrow("조회수");
  });
});

describe("조회수·링크 맞추기", () => {
  const url = (number: number) => `https://wbusan.knou.ac.kr/bbs/regional/2359/${number}/artclView.do`;
  const post = (number: number, date: string, views: number) => ({ number, href: url(number), date, views });
  const posting = (round: number, postedAt: string, postUrl: string, count: number | null = null) => ({
    id: `r${round}`,
    data: { boardId: "regional-2", campaignId: CAMPAIGN, round, postedAt, title: "", postUrl, count },
  });

  it("글 번호는 경로형·enc형 모두 읽음", () => {
    const enc = btoa(encodeURIComponent("fnct1|@@|/bbs/regional/2359/806383/artclView.do?page=1"));
    expect(knouArticleNo(url(806383))).toBe(806383);
    expect(knouArticleNo(`https://wbusan.knou.ac.kr/regional/2372/subview.do?enc=${enc}`)).toBe(806383);
    expect(knouArticleNo("")).toBeNull();
  });

  it("맞는 링크는 조회수만, 다른 지역 글 링크는 같은 날 글로 바꿈", () => {
    const result = reconcilePostings(
      [posting(1, "2026-07-22", url(806383), 59), posting(6, "2026-08-29", url(811116))],
      [post(811107, "2026-08-28", 348), post(806383, "2026-07-22", 158)],
    );
    expect(result).toEqual([
      { id: "r1", data: { count: 158 } },
      { id: "r6", data: { postUrl: url(811107), count: 348 } },
    ]);
  });

  it("두 차수가 같은 링크면 게시일이 다른 쪽만 바꿈", () => {
    const result = reconcilePostings(
      [posting(1, "2026-07-22", url(1), 197), posting(2, "2026-07-27", url(1), 197)],
      [post(1, "2026-07-22", 197), post(2, "2026-07-27", 80)],
    );
    expect(result).toEqual([{ id: "r2", data: { postUrl: url(2), count: 80 } }]);
  });

  it("후보가 없거나 여럿이면 건드리지 않음", () => {
    const wrong = [posting(6, "2026-08-28", url(9))];
    expect(reconcilePostings(wrong, [post(1, "2026-07-22", 1)])).toEqual([]);
    expect(reconcilePostings(wrong, [post(1, "2026-08-28", 1), post(2, "2026-08-28", 2)])).toEqual([]);
  });

  it("글 목록 검증", () => {
    expect(parseListedPosts([post(1, "2026-07-22", 3)])).toEqual([post(1, "2026-07-22", 3)]);
    expect(() => parseListedPosts([{ ...post(1, "2026-07-22", 3), number: 2 }])).toThrow("번호");
    expect(() => parseListedPosts([{ ...post(1, "2026-07-22", 3), href: "https://example.com/1/artclView.do" }])).toThrow("방송대");
    expect(() => parseListedPosts("x")).toThrow();
  });
});
