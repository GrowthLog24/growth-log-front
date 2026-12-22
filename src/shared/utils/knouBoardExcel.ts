import * as XLSX from "xlsx";
import type { PromotionBoardSnapshot } from "@/domain/entities";

/** 내보내기 시트 이름 */
export const KNOU_BOARD_SHEET_NAME = "방송대 홍보 게시판";

const FIXED_COLUMNS = [
  "번호",
  "구분",
  "소속",
  "게시 대상",
  "게시판 명칭",
  "1p 게시여부",
  "확인 상태",
  "대표 홈페이지",
  "게시판 링크",
  "확인일",
  "비고",
  "총 조회수",
] as const;

type Cell = string | number | null;

/**
 * 게시판 스냅샷을 엑셀 행(헤더 포함)으로 바꿉니다. 회차마다 `N차 게시 / 제목 / 링크 / 조회수` 4칸이 붙습니다.
 *
 * @param {PromotionBoardSnapshot} snapshot - 게시판 스냅샷
 * @returns {Cell[][]} 첫 행이 헤더인 2차원 배열
 */
export function knouBoardRows(snapshot: PromotionBoardSnapshot): Cell[][] {
  const header: Cell[] = [...FIXED_COLUMNS];
  for (const round of snapshot.postRounds) {
    header.push(`${round}차 게시`, `${round}차 게시 제목`, `${round}차 링크`, `${round}차 조회수`);
  }

  const rows: Cell[][] = [header];
  snapshot.boards.forEach((board, index) => {
    const row: Cell[] = [
      index + 1,
      board.type,
      board.group,
      board.name,
      board.boardName,
      board.firstPageStatus,
      board.status,
      board.homepageUrl,
      board.boardUrl,
      board.lastChecked,
      board.note,
      board.totalPosts,
    ];
    for (const round of snapshot.postRounds) {
      const posting = board.postings.find((item) => item.round === round);
      row.push(posting?.postedAt ?? "", posting?.title ?? "", posting?.postUrl ?? "", posting?.count ?? null);
    }
    rows.push(row);
  });
  return rows;
}

/**
 * 게시판 스냅샷을 엑셀 파일로 내려받습니다 (브라우저 전용).
 *
 * @param {PromotionBoardSnapshot} snapshot - 게시판 스냅샷
 * @param {string} fileName - 저장할 파일 이름
 */
export function downloadKnouBoardExport(snapshot: PromotionBoardSnapshot, fileName: string): void {
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet(knouBoardRows(snapshot)), KNOU_BOARD_SHEET_NAME);
  XLSX.writeFile(workbook, fileName);
}
