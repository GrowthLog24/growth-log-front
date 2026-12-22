"use client";

import { ExternalLink, RefreshCw } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  KNOU_EXTENSION_VERSION,
  KNOU_JOB_STATUS_LABELS,
  type KnouBoardJobStatus,
  type KnouJob,
} from "@/shared/lib/knouExtension";
import type { KnouExtensionStatus } from "@/presentation/hooks/useKnouExtension";

type KnouExtensionPanelProps = {
  status: KnouExtensionStatus;
  version: string;
  job: KnouJob | null;
  error: string;
  onCheck: () => void;
  onResume: () => void;
  onCancel: () => void;
  onFocusBoard: (boardId: string) => void;
};

const STATUS_CLASS: Record<KnouBoardJobStatus, string> = {
  waiting: "bg-slate-100 text-slate-600",
  working: "bg-blue-50 text-blue-700",
  checked: "bg-emerald-50 text-emerald-700",
  filled: "bg-amber-50 text-amber-700",
  submitted: "bg-emerald-50 text-emerald-700",
  failed: "bg-red-50 text-red-700",
  needsCheck: "bg-orange-50 text-orange-700",
  notSubmitted: "bg-slate-100 text-slate-600",
  cancelled: "bg-slate-100 text-slate-500",
};

/** 방송대 게시 도우미(Chrome 확장) 연결 상태와 마지막 게시 작업의 게시판별 진행 상황 */
export function KnouExtensionPanel({
  status,
  version,
  job,
  error,
  onCheck,
  onResume,
  onCancel,
  onFocusBoard,
}: KnouExtensionPanelProps) {
  const isReady = status === "ready";
  const isOutdated = isReady && version !== "" && version !== KNOU_EXTENSION_VERSION;
  const counts = new Map<KnouBoardJobStatus, number>();
  for (const board of job?.boards ?? []) counts.set(board.status, (counts.get(board.status) ?? 0) + 1);

  return (
    <section
      className={`mt-4 rounded-md border p-3.5 ${isReady ? "border-emerald-200 bg-emerald-50/50" : "border-amber-200 bg-amber-50/70"}`}
      aria-label="방송대 게시 도우미"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span
              className={`size-2 rounded-full ${status === "checking" ? "animate-pulse bg-muted-foreground" : isReady ? "bg-emerald-500" : "bg-amber-500"}`}
              aria-hidden="true"
            />
            <h3 className="text-xs font-semibold">
              {status === "checking"
                ? "방송대 게시 도우미 확인 중"
                : isReady
                  ? `방송대 게시 도우미 연결됨${version ? ` · v${version}` : ""}`
                  : "방송대 게시 도우미(Chrome 확장)가 필요합니다"}
            </h3>
          </div>
          <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
            {isReady
              ? "이 Chrome에서 방송대에 로그인해 두면, 선택한 게시판을 하나씩 열어 글을 채웁니다."
              : "아직 설치하지 않았다면 ‘방송대 게시 도우미 설치’ 안내를 따라 설치한 뒤 이 화면을 새로고침하세요."}
          </p>
          {isOutdated ? (
            <p className="mt-1 text-[11px] font-medium text-amber-700">
              설치된 버전(v{version})이 최신 버전(v{KNOU_EXTENSION_VERSION})과 다릅니다. 업데이트해 주세요.
            </p>
          ) : null}
          {isOutdated || status === "missing" ? (
            <a href="#knou-extension-guide" className="mt-1 inline-block text-[11px] font-medium text-primary underline">
              내려받기·설치 안내 보기
            </a>
          ) : null}
        </div>
        <Button variant="outline" size="sm" disabled={status === "checking"} onClick={onCheck}>
          <RefreshCw className={`h-4 w-4 ${status === "checking" ? "animate-spin" : ""}`} />
          다시 확인
        </Button>
      </div>

      {error ? <p className="mt-2 text-[11px] text-red-600">{error}</p> : null}

      {isReady && job ? (
        <div className="mt-3 border-t pt-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs">
              <strong>{job.kind === "check" ? "1페이지 확인" : `${job.campaignLabel} ${job.round}차`}</strong>
              <span className="ml-1 text-muted-foreground">
                {job.kind === "check" ? "" : ` · ${job.autoSubmit ? "자동 등록" : "채우기만"}`} · {job.boards.length}곳
                {[...counts].map(([key, count]) => ` · ${KNOU_JOB_STATUS_LABELS[key]} ${count}`).join("")}
              </span>
            </p>
            <div className="flex gap-2">
              {job.status === "paused" ? (
                <Button size="sm" onClick={onResume}>이어서 진행</Button>
              ) : null}
              {job.status !== "done" && !job.cancelRequested ? (
                <Button size="sm" variant="outline" onClick={onCancel}>남은 게시판 멈추기</Button>
              ) : null}
            </div>
          </div>
          <ul className="mt-2 grid max-h-72 gap-1 overflow-y-auto">
            {job.boards.map((board) => (
              <li key={board.boardId} className="flex flex-wrap items-center gap-2 rounded border bg-white px-2 py-1.5 text-xs">
                <Badge variant="secondary" className={STATUS_CLASS[board.status]}>
                  {board.status === "checked" ? (board.found ? "1p 있음" : "1p 없음") : KNOU_JOB_STATUS_LABELS[board.status]}
                </Badge>
                <span className="font-medium">{board.name || board.boardId}</span>
                <span className="min-w-0 flex-1 truncate text-muted-foreground" title={board.message}>{board.message}</span>
                {board.matches?.[0] ? (
                  <a className="inline-flex items-center gap-1 text-primary hover:underline" href={board.matches[0].href} target="_blank" rel="noreferrer">
                    글 보기 <ExternalLink className="h-3 w-3" />
                  </a>
                ) : null}
                {board.postUrl ? (
                  <a className="inline-flex items-center gap-1 text-primary hover:underline" href={board.postUrl} target="_blank" rel="noreferrer">
                    게시글 <ExternalLink className="h-3 w-3" />
                  </a>
                ) : null}
                {board.status === "submitted" || board.status === "checked" ? (
                  <span className="text-[10px] text-muted-foreground">{board.recorded ? "기록됨" : "기록 중…"}</span>
                ) : null}
                {board.tabId !== null && ["filled", "failed", "needsCheck"].includes(board.status) ? (
                  <Button size="sm" variant="ghost" className="h-6 px-2 text-[11px]" onClick={() => onFocusBoard(board.boardId)}>
                    탭 보기
                  </Button>
                ) : null}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  );
}
