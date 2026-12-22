"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Loader2, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ConfirmDialog } from "@/presentation/components/admin";
import {
  deleteKnouBoardAction,
  deleteKnouPostingAction,
  saveKnouBoardAction,
  saveKnouPostingAction,
} from "@/app/admin/_actions/promotion";
import { BOARD_STATUSES, BOARD_TYPES, FIRST_PAGE_STATUSES } from "@/domain/knouPromotion/records";
import type { PromotionBoard } from "@/domain/entities";
import type { KnouCampaign } from "@/domain/knouPromotion/records";

type BoardEditDialogProps = {
  /** 차수 기록을 편집할 홍보 묶음 (없으면 차수 기록 편집을 숨김) */
  campaign: KnouCampaign | null;
  /** 수정할 게시판 (새로 만들 때 null) */
  board: PromotionBoard | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** 저장·삭제 후 목록을 다시 읽도록 호출합니다. */
  onChanged: () => void;
};

type BoardForm = {
  type: string;
  group: string;
  name: string;
  boardName: string;
  status: string;
  firstPageStatus: string;
  homepageUrl: string;
  boardUrl: string;
  lastChecked: string;
  note: string;
  totalPosts: string;
};

type PostingRow = {
  round: number;
  postedAt: string;
  title: string;
  postUrl: string;
  count: string;
  /** 저장소에 이미 있는 기록인지 (삭제 버튼 노출용) */
  persisted: boolean;
};

const EMPTY_FORM: BoardForm = {
  type: "학과",
  group: "",
  name: "",
  boardName: "",
  status: "확인 필요",
  firstPageStatus: "X",
  homepageUrl: "",
  boardUrl: "",
  lastChecked: "",
  note: "",
  totalPosts: "",
};

function formFromBoard(board: PromotionBoard | null): BoardForm {
  if (!board) return EMPTY_FORM;
  return {
    type: board.type,
    group: board.group,
    name: board.name,
    boardName: board.boardName,
    status: board.status,
    firstPageStatus: board.firstPageStatus,
    homepageUrl: board.homepageUrl,
    boardUrl: board.boardUrl,
    lastChecked: board.lastChecked,
    note: board.note,
    totalPosts: board.totalPosts === null ? "" : String(board.totalPosts),
  };
}

function rowsFromBoard(board: PromotionBoard | null): PostingRow[] {
  if (!board) return [];
  const rows: PostingRow[] = [];
  for (const posting of board.postings) {
    if (!posting.postedAt && !posting.title && !posting.postUrl && posting.count === null) continue;
    rows.push({
      round: posting.round,
      postedAt: posting.postedAt,
      title: posting.title,
      postUrl: posting.postUrl,
      count: posting.count === null ? "" : String(posting.count),
      persisted: true,
    });
  }
  return rows;
}

function errorMessage(reason: unknown, fallback: string): string {
  return reason instanceof Error && reason.message ? reason.message : fallback;
}

const selectClass = "h-9 w-full rounded-md border bg-transparent px-2 text-sm";

/**
 * 방송대 홍보 게시판 추가·수정 다이얼로그.
 * 게시판 정보와, 선택한 홍보 묶음의 차수별 게시 기록(날짜·제목·링크·소계)을 직접 고칠 수 있습니다.
 * 열 때마다 새 상태로 시작하도록 부모에서 `key`를 게시판 ID로 지정해 주세요.
 */
export function BoardEditDialog({ board, campaign, open, onOpenChange, onChanged }: BoardEditDialogProps) {
  const [form, setForm] = useState<BoardForm>(() => formFromBoard(board));
  const [postings, setPostings] = useState<PostingRow[]>(() => rowsFromBoard(board));
  const [busy, setBusy] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const isNew = board === null;

  const updateForm = (key: keyof BoardForm, value: string) => setForm((current) => ({ ...current, [key]: value }));
  const updatePosting = (index: number, key: keyof Omit<PostingRow, "round" | "persisted">, value: string) =>
    setPostings((current) => current.map((row, i) => (i === index ? { ...row, [key]: value } : row)));

  const saveBoard = async () => {
    setBusy("board");
    try {
      await saveKnouBoardAction(board?.id ?? null, form);
      toast.success(isNew ? "게시판을 추가했습니다." : "게시판 정보를 저장했습니다.");
      onChanged();
      if (isNew) onOpenChange(false);
    } catch (reason) {
      toast.error(errorMessage(reason, "게시판을 저장하지 못했습니다."));
    } finally {
      setBusy(null);
    }
  };

  const deleteBoard = async () => {
    if (!board) return;
    setBusy("delete");
    try {
      await deleteKnouBoardAction(board.id);
      toast.success("게시판을 삭제했습니다.");
      setConfirmDelete(false);
      onChanged();
      onOpenChange(false);
    } catch (reason) {
      toast.error(errorMessage(reason, "게시판을 삭제하지 못했습니다."));
    } finally {
      setBusy(null);
    }
  };

  const savePosting = async (index: number) => {
    if (!board || !campaign) return;
    const row = postings[index];
    setBusy(`posting-${row.round}`);
    try {
      await saveKnouPostingAction({ boardId: board.id, campaignId: campaign.id, ...row });
      setPostings((current) => current.map((item, i) => (i === index ? { ...item, persisted: true } : item)));
      toast.success(`${row.round}차 기록을 저장했습니다.`);
      onChanged();
    } catch (reason) {
      toast.error(errorMessage(reason, "게시 기록을 저장하지 못했습니다."));
    } finally {
      setBusy(null);
    }
  };

  const removePosting = async (index: number) => {
    if (!board || !campaign) return;
    const row = postings[index];
    if (!row.persisted) {
      setPostings((current) => current.filter((_, i) => i !== index));
      return;
    }
    setBusy(`posting-${row.round}`);
    try {
      await deleteKnouPostingAction(board.id, campaign.id, row.round);
      setPostings((current) => current.filter((_, i) => i !== index));
      toast.success(`${row.round}차 기록을 삭제했습니다.`);
      onChanged();
    } catch (reason) {
      toast.error(errorMessage(reason, "게시 기록을 삭제하지 못했습니다."));
    } finally {
      setBusy(null);
    }
  };

  const addPosting = () => {
    const nextRound = Math.max(0, ...postings.map((row) => row.round)) + 1;
    setPostings((current) => [
      ...current,
      { round: nextRound, postedAt: "", title: "", postUrl: "", count: "", persisted: false },
    ]);
  };

  const textField = (key: keyof BoardForm, label: string, placeholder = "", type = "text") => (
    <div className="grid gap-1.5">
      <Label htmlFor={`board-${key}`} className="text-[11px] text-muted-foreground">{label}</Label>
      <Input
        id={`board-${key}`}
        type={type}
        value={form[key]}
        placeholder={placeholder}
        onChange={(event) => updateForm(key, event.target.value)}
      />
    </div>
  );

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle>{isNew ? "게시판 추가" : `${board.name} 편집`}</DialogTitle>
            <DialogDescription>
              방송대 홍보 게시 대상 정보와 회차별 게시 기록을 관리합니다. 링크는 방송대(knou.ac.kr) https 주소만 저장됩니다.
            </DialogDescription>
          </DialogHeader>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="grid gap-1.5">
              <Label htmlFor="board-type" className="text-[11px] text-muted-foreground">구분</Label>
              <select id="board-type" className={selectClass} value={form.type} onChange={(event) => updateForm("type", event.target.value)}>
                {BOARD_TYPES.map((option) => <option key={option} value={option}>{option}</option>)}
              </select>
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="board-status" className="text-[11px] text-muted-foreground">확인 상태</Label>
              <select id="board-status" className={selectClass} value={form.status} onChange={(event) => updateForm("status", event.target.value)}>
                {BOARD_STATUSES.map((option) => <option key={option} value={option}>{option}</option>)}
              </select>
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="board-firstPage" className="text-[11px] text-muted-foreground">1p 게시 여부</Label>
              <select id="board-firstPage" className={selectClass} value={form.firstPageStatus} onChange={(event) => updateForm("firstPageStatus", event.target.value)}>
                {FIRST_PAGE_STATUSES.map((option) => <option key={option} value={option}>{option}</option>)}
              </select>
            </div>
            {textField("name", "게시 대상 (학과·지역대학 이름)", "국어국문학과")}
            {textField("group", "소속", "인문과학대학")}
            {textField("boardName", "게시판 명칭", "학생게시판")}
            <div className="sm:col-span-3">{textField("boardUrl", "게시판 링크", "https://...knou.ac.kr/...")}</div>
            <div className="sm:col-span-3">{textField("homepageUrl", "대표 홈페이지", "https://...knou.ac.kr/")}</div>
            {textField("lastChecked", "확인일", "", "date")}
            {textField("totalPosts", "총계", "", "number")}
            {textField("note", "비고")}
          </div>

          <DialogFooter className="gap-2 sm:justify-between">
            {!isNew ? (
              <Button variant="outline" className="text-destructive" disabled={busy !== null} onClick={() => setConfirmDelete(true)}>
                <Trash2 className="h-4 w-4" />
                게시판 삭제
              </Button>
            ) : <span />}
            <Button disabled={busy !== null} onClick={() => void saveBoard()}>
              {busy === "board" && <Loader2 className="h-4 w-4 animate-spin" />}
              {isNew ? "게시판 추가" : "게시판 정보 저장"}
            </Button>
          </DialogFooter>

          {!isNew && campaign ? (
            <section className="mt-2 border-t pt-4" aria-label="차수별 게시 기록">
              <div className="mb-2 flex items-center justify-between">
                <h3 className="text-sm font-semibold">{campaign.label} · 차수별 게시 기록</h3>
                <Button variant="outline" size="sm" disabled={busy !== null} onClick={addPosting}>
                  <Plus className="h-4 w-4" />
                  차수 추가
                </Button>
              </div>
              {postings.length === 0 ? (
                <p className="py-4 text-center text-xs text-muted-foreground">아직 게시 기록이 없습니다.</p>
              ) : (
                <div className="grid gap-2">
                  {postings.map((row, index) => (
                    <div key={row.round} className="grid grid-cols-1 items-end gap-2 rounded-md border p-2 sm:grid-cols-[56px_140px_1fr_1fr_72px_auto]">
                      <span className="text-xs font-semibold sm:pb-2.5">{row.round}차</span>
                      <Input type="date" aria-label={`${row.round}차 게시일`} value={row.postedAt} onChange={(event) => updatePosting(index, "postedAt", event.target.value)} />
                      <Input aria-label={`${row.round}차 제목`} placeholder="게시글 제목" value={row.title} onChange={(event) => updatePosting(index, "title", event.target.value)} />
                      <Input aria-label={`${row.round}차 링크`} placeholder="게시글 링크" value={row.postUrl} onChange={(event) => updatePosting(index, "postUrl", event.target.value)} />
                      <Input type="number" min={0} aria-label={`${row.round}차 소계`} placeholder="소계" value={row.count} onChange={(event) => updatePosting(index, "count", event.target.value)} />
                      <div className="flex gap-1">
                        <Button size="sm" disabled={busy !== null} onClick={() => void savePosting(index)}>
                          {busy === `posting-${row.round}` && <Loader2 className="h-4 w-4 animate-spin" />}
                          저장
                        </Button>
                        <Button size="sm" variant="ghost" aria-label={`${row.round}차 기록 삭제`} disabled={busy !== null} onClick={() => void removePosting(index)}>
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          ) : null}
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title="게시판 삭제"
        description={`${board?.name ?? ""} 게시판과 회차별 게시 기록이 모두 삭제됩니다. 되돌릴 수 없습니다.`}
        confirmText="삭제"
        variant="destructive"
        loading={busy === "delete"}
        onConfirm={() => void deleteBoard()}
      />
    </>
  );
}
