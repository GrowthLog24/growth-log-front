"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { saveKnouFirstPageCheckAction, saveKnouPostingAction, syncKnouPostingsAction } from "@/app/admin/_actions/promotion";
import {
  pendingRecords,
  sendToKnouExtension,
  shouldWatchJob,
  toKstDate,
  type KnouBoardJobItem,
  type KnouJob,
  type KnouJobRequest,
} from "@/shared/lib/knouExtension";

/** 결과 한 건을 Firestore에 저장합니다. 게시 작업은 차수 기록과 1p 게시 O, 확인 작업은 1p 게시 여부·확인일과 기존 기록의 조회수·링크입니다. */
async function saveResult(job: KnouJob, board: KnouBoardJobItem): Promise<void> {
  if (job.kind === "check") {
    await saveKnouFirstPageCheckAction(board.boardId, board.found === true, toKstDate(board.checkedAt ?? ""));
    if (board.posts?.length) await syncKnouPostingsAction(board.boardId, board.posts);
    return;
  }
  const postedAt = toKstDate(board.submittedAt);
  await saveKnouPostingAction({
    boardId: board.boardId,
    campaignId: job.campaignId,
    round: job.round,
    postedAt,
    title: job.title,
    postUrl: board.postUrl,
    count: board.views ?? null,
  });
  // 방금 올린 글은 목록 1페이지 맨 위에 있으므로, 따로 확인하지 않아도 1p 게시를 O로 바꿉니다.
  await saveKnouFirstPageCheckAction(board.boardId, true, postedAt);
}

export type KnouExtensionStatus = "checking" | "ready" | "missing";

const POLL_INTERVAL_MS = 2000;

/**
 * 방송대 게시 도우미 확장과 연결해 게시 작업을 보내고, 진행 상황을 지켜보며, 등록된 글을 Firestore에 기록합니다.
 *
 * 확장이 결과를 보관하므로 어드민 탭을 닫았다가 다시 열어도 아직 기록하지 않은 결과를 이어서 기록합니다.
 *
 * @param {() => void} onRecorded - 게시 기록을 저장한 뒤 표를 새로 읽도록 호출
 */
export function useKnouExtension(onRecorded: () => void) {
  const [status, setStatus] = useState<KnouExtensionStatus>("checking");
  const [version, setVersion] = useState("");
  const [job, setJob] = useState<KnouJob | null>(null);
  const [error, setError] = useState("");
  const recordingRef = useRef(false);
  const onRecordedRef = useRef(onRecorded);
  useEffect(() => {
    onRecordedRef.current = onRecorded;
  }, [onRecorded]);

  /** 아직 기록하지 않은 결과(등록 완료·1페이지 확인 완료)를 Firestore에 기록하고 확장에 알립니다. */
  const recordResults = useCallback(async (current: KnouJob) => {
    const pending = pendingRecords(current);
    if (pending.length === 0 || recordingRef.current) return;
    recordingRef.current = true;
    try {
      const recorded: string[] = [];
      const failures: string[] = [];
      for (const board of pending) {
        try {
          await saveResult(current, board);
          recorded.push(board.boardId);
        } catch (reason) {
          failures.push(`${board.name}: ${reason instanceof Error ? reason.message : String(reason)}`);
        }
      }
      if (recorded.length > 0) {
        await sendToKnouExtension({ type: "ackBoards", jobId: current.id, boardIds: recorded });
        onRecordedRef.current();
      }
      setError(failures.length > 0 ? `결과 저장 실패 — ${failures.join(" / ")}` : "");
    } finally {
      recordingRef.current = false;
    }
  }, []);

  /** 확장에서 작업 상태를 다시 읽습니다. */
  const refreshJob = useCallback(
    async (jobId?: string) => {
      try {
        const response = await sendToKnouExtension({ type: "getJob", jobId });
        const next = (response.job as KnouJob | null) ?? null;
        setJob(next);
        if (next) await recordResults(next);
        return next;
      } catch (reason) {
        setError(reason instanceof Error ? reason.message : String(reason));
        return null;
      }
    },
    [recordResults],
  );

  /** 확장이 설치돼 있는지 확인하고, 마지막 작업을 불러옵니다. */
  const check = useCallback(async () => {
    setStatus("checking");
    try {
      const response = await sendToKnouExtension({ type: "ping" }, 2000);
      setVersion(String(response.version ?? ""));
      setStatus("ready");
      setError("");
      await refreshJob();
    } catch {
      setStatus("missing");
    }
  }, [refreshJob]);

  useEffect(() => {
    // 마운트 시 한 번 확장 연결을 확인합니다 (외부 시스템 동기화).
    void check();
  }, [check]);

  // 작업이 진행 중이거나 사람이 등록하기를 기다리는 동안 계속 상태를 읽습니다.
  const watching = status === "ready" && shouldWatchJob(job);
  const jobId = job?.id;
  useEffect(() => {
    if (!watching || !jobId) return;
    const timer = setInterval(() => void refreshJob(jobId), POLL_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [watching, jobId, refreshJob]);

  /**
   * 게시 작업 또는 1페이지 확인 작업을 시작합니다.
   *
   * @param {KnouJobRequest | { kind: "check"; boards: KnouJobRequest["boards"] }} request - 작업 내용
   */
  const start = useCallback(
    async (request: KnouJobRequest | { kind: "check"; boards: KnouJobRequest["boards"] }) => {
      const response = await sendToKnouExtension({ type: "startJob", job: request });
      setError("");
      await refreshJob(String(response.jobId));
    },
    [refreshJob],
  );

  const command = useCallback(
    async (message: Record<string, unknown>) => {
      try {
        await sendToKnouExtension(message);
        if (job) await refreshJob(job.id);
      } catch (reason) {
        setError(reason instanceof Error ? reason.message : String(reason));
      }
    },
    [job, refreshJob],
  );

  return {
    status,
    version,
    job,
    error,
    check,
    start,
    resume: () => (job ? command({ type: "resumeJob", jobId: job.id }) : Promise.resolve()),
    cancel: () => (job ? command({ type: "cancelJob", jobId: job.id }) : Promise.resolve()),
    focusBoard: (boardId: string) => (job ? command({ type: "focusBoard", jobId: job.id, boardId }) : Promise.resolve()),
  };
}

/** 페이지에서 만든 확장 연결을 하위 컴포넌트에 넘길 때 쓰는 타입 */
export type KnouExtension = ReturnType<typeof useKnouExtension>;
