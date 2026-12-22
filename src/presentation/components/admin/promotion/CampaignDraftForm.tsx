"use client";

import { useCallback, useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { ConfirmDialog } from "@/presentation/components/admin";
import type { KnouExtension } from "@/presentation/hooks/useKnouExtension";
import type { PromotionBoard } from "@/domain/entities";
import type { KnouCampaign } from "@/domain/knouPromotion/records";
import { splitBoardsForJob } from "@/shared/lib/knouExtension";
import { KnouExtensionPanel } from "./KnouExtensionPanel";

type CampaignDraftFormProps = {
  selectedBoards: PromotionBoard[];
  /** 게시 기록을 남길 홍보 묶음 (표에서 고른 묶음) */
  campaign: KnouCampaign | null;
  /** 그 묶음에 이미 기록된 차수 */
  postRounds: number[];
  onNotice: (message: string) => void;
  /** 방송대 게시 도우미 연결 (페이지에서 한 번 만들어 표와 함께 씀) */
  extension: KnouExtension;
};

function createPreviewDocument(fragment: string) {
  const content = fragment.trim() || '<div class="preview-empty">HTML 조각을 붙여넣으면 여기에 미리보기가 표시됩니다.</div>';

  return `<!doctype html>
<html lang="ko">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src https: data:; media-src https: data:; style-src 'unsafe-inline' https:; font-src https: data:; form-action 'none'; base-uri 'none'; frame-src 'none'; connect-src 'none'" />
    <style>
      :root { color-scheme: light; font-family: Arial, "Noto Sans KR", sans-serif; }
      * { box-sizing: border-box; }
      html, body { min-height: 100%; margin: 0; }
      body { padding: 20px; color: #1e293b; background: #ffffff; line-height: 1.6; overflow-wrap: anywhere; }
      img, video, iframe { max-width: 100%; }
      table { max-width: 100%; border-collapse: collapse; }
      pre { overflow: auto; white-space: pre-wrap; }
      .preview-empty { display: grid; min-height: 220px; place-items: center; color: #94a3b8; font-size: 12px; text-align: center; }
    </style>
  </head>
  <body>${content}</body>
</html>`;
}

/**
 * 방송대 홍보 게시글 작성 및 게시 자동화 요청 폼.
 * 방송대 게시 도우미(Chrome 확장)가 고른 게시판을 하나씩 열어 글을 채우고, 켜 두면 등록까지 합니다.
 * 등록된 글은 고른 홍보 묶음의 차수 기록으로 저장됩니다.
 *
 * 홍보 묶음이 바뀌면 차수 기본값을 다시 잡도록 부모에서 `key`를 묶음 ID로 지정해 주세요.
 */
export function CampaignDraftForm({ selectedBoards, campaign, postRounds, onNotice, extension }: CampaignDraftFormProps) {
  const lastRound = postRounds.length > 0 ? Math.max(...postRounds) : 0;
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [starting, setStarting] = useState(false);
  const [postRound, setPostRound] = useState(String(lastRound + 1));
  const postingRound = Math.max(1, Math.trunc(Number(postRound) || 1));
  const [postTitle, setPostTitle] = useState("");
  const [htmlContent, setHtmlContent] = useState("");
  const [autoSubmit, setAutoSubmit] = useState(false);
  const previewDocument = useMemo(() => createPreviewDocument(htmlContent), [htmlContent]);
  const plan = useMemo(() => splitBoardsForJob(selectedBoards, postingRound), [selectedBoards, postingRound]);
  const jobBusy = extension.job !== null && extension.job.status !== "done";

  const disabledReason = (() => {
    if (!campaign) return "표 위에서 홍보 묶음을 먼저 만들거나 골라 주세요.";
    if (selectedBoards.length === 0) return "게시판을 먼저 선택하세요.";
    if (plan.targets.length === 0) return `선택한 게시판 모두 ${postingRound}차 기록이 이미 있거나 게시판 주소가 없습니다.`;
    if (extension.status !== "ready") return "방송대 게시 도우미(Chrome 확장)를 먼저 연결하세요.";
    if (jobBusy) return "진행 중인 작업이 끝나면 다시 시작할 수 있습니다.";
    if (!postTitle.trim()) return "게시글 제목을 입력하세요.";
    if (!htmlContent.trim()) return "게시글 HTML 내용을 입력하세요.";
    return "";
  })();

  const startJob = useCallback(async () => {
    setConfirmOpen(false);
    if (!campaign) return;
    setStarting(true);
    try {
      await extension.start({
        campaignId: campaign.id,
        campaignLabel: campaign.label,
        round: postingRound,
        kind: "post",
        title: postTitle.trim(),
        html: htmlContent,
        autoSubmit,
        boards: plan.targets,
      });
      onNotice(`${plan.targets.length}곳 게시 작업을 시작했습니다. 아래에서 진행 상황을 볼 수 있습니다.`);
    } catch (reason) {
      onNotice(reason instanceof Error ? reason.message : "게시 작업을 시작하지 못했습니다.");
    } finally {
      setStarting(false);
    }
  }, [autoSubmit, campaign, extension, htmlContent, onNotice, plan.targets, postTitle, postingRound]);

  const skippedNote = [
    plan.alreadyPosted.length > 0 ? `${postingRound}차 기록이 이미 있어 건너뜀: ${plan.alreadyPosted.join(", ")}.` : "",
    plan.noLink.length > 0 ? `게시판 주소가 없어 건너뜀: ${plan.noLink.join(", ")}.` : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <>
      <Card className="py-5 sm:py-6">
        <CardContent className="px-5 sm:px-6">
          <div className="flex items-start justify-between gap-5 border-b pb-4">
            <div>
              <span className="text-[10px] font-semibold tracking-wide text-primary uppercase">빠른 시작</span>
              <h2 className="mt-1 text-base font-semibold">새 홍보 게시글 작성</h2>
              <p className="mt-1 text-xs text-muted-foreground">글을 쓰고 표에서 게시판을 고른 뒤 게시를 누르세요.</p>
            </div>
            <Badge variant="secondary">{campaign ? campaign.label : "홍보 묶음 없음"}</Badge>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3.5 sm:grid-cols-[0.7fr_1.3fr]">
            <div className="grid gap-1.5">
              <Label htmlFor="postRound" className="text-[11px] text-muted-foreground">
                게시 차수 {lastRound > 0 ? `(마지막 기록 ${lastRound}차)` : ""}
              </Label>
              <div className="flex items-center gap-2">
                <Input
                  id="postRound"
                  name="postRound"
                  type="number"
                  min={1}
                  step={1}
                  value={postRound}
                  onChange={(event) => setPostRound(event.currentTarget.value)}
                  onBlur={() => setPostRound(String(postingRound))}
                />
                <span className="shrink-0 text-sm font-medium">차</span>
              </div>
            </div>
            <div className="grid gap-1.5">
              <Label className="text-[11px] text-muted-foreground">게시글 제목</Label>
              <Input
                name="postTitle"
                value={postTitle}
                onChange={(event) => setPostTitle(event.target.value)}
                placeholder="게시판에 표시될 제목을 입력하세요"
              />
            </div>
            <div className="grid gap-3.5 sm:col-span-2 lg:grid-cols-2">
              <div className="grid gap-1.5">
                <Label className="text-[11px] text-muted-foreground">게시글 내용 (HTML)</Label>
                <Textarea
                  className="h-80 field-sizing-fixed resize-y overflow-auto font-mono text-xs leading-relaxed"
                  name="postHtml"
                  value={htmlContent}
                  onChange={(event) => setHtmlContent(event.target.value)}
                  placeholder="<div>게시할 HTML 조각을 붙여넣으세요.</div>"
                />
              </div>
              <div className="grid gap-1.5 text-[11px] font-medium text-muted-foreground">
                <div className="flex items-center justify-between gap-3">
                  <span>HTML 조각 미리보기</span>
                  <span className="text-[10px] font-medium text-emerald-600">스크립트 차단됨</span>
                </div>
                <iframe
                  className="h-80 w-full rounded-md border bg-white"
                  title="HTML 게시글 미리보기"
                  sandbox="allow-same-origin"
                  referrerPolicy="no-referrer"
                  srcDoc={previewDocument}
                />
              </div>
            </div>
          </div>

          <KnouExtensionPanel
            status={extension.status}
            version={extension.version}
            job={extension.job}
            error={extension.error}
            onCheck={() => void extension.check()}
            onResume={() => void extension.resume()}
            onCancel={() => void extension.cancel()}
            onFocusBoard={(boardId) => void extension.focusBoard(boardId)}
          />

          <div className="mt-4 flex w-full flex-wrap items-center justify-end gap-2">
            <label className="mr-auto flex items-center gap-2 text-xs text-muted-foreground">
              <Switch checked={autoSubmit} onCheckedChange={setAutoSubmit} aria-label="등록까지 자동으로" />
              <span>
                등록까지 자동으로
                {autoSubmit ? (
                  <span className="ml-1 text-amber-600">사람 확인 없이 바로 등록됩니다</span>
                ) : (
                  <span className="ml-1">꺼 두면 내용만 채우고, 방송대 탭에서 직접 등록합니다</span>
                )}
              </span>
            </label>
            <span className="mr-1 text-xs text-muted-foreground">
              {selectedBoards.length}개 선택{plan.targets.length !== selectedBoards.length ? ` · 게시 대상 ${plan.targets.length}곳` : ""}
            </span>
            <Button
              disabled={Boolean(disabledReason) || starting}
              title={disabledReason || "선택한 게시판에 글을 올립니다."}
              onClick={() => setConfirmOpen(true)}
            >
              {starting ? "시작하는 중…" : "게시"}
            </Button>
            {disabledReason ? (
              <p className="mt-1 basis-full text-right text-[11px] leading-relaxed text-amber-600">{disabledReason}</p>
            ) : null}
          </div>
        </CardContent>
      </Card>

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title={`${campaign?.label ?? ""} ${postingRound}차 게시`}
        description={[
          `게시판 ${plan.targets.length}곳을 하나씩 열어 제목과 본문을 채웁니다.`,
          autoSubmit
            ? "‘등록까지 자동으로’가 켜져 있어 방송대에 바로 등록됩니다. 등록된 글은 게시 기록에 자동으로 저장됩니다."
            : "등록은 하지 않습니다. 열린 방송대 탭에서 확인하고 직접 등록하면, 도우미가 알아채서 게시 기록에 저장합니다.",
          skippedNote,
        ]
          .filter(Boolean)
          .join(" ")}
        confirmText={autoSubmit ? "게시·등록" : "채우기 시작"}
        onConfirm={() => void startJob()}
      />
    </>
  );
}
