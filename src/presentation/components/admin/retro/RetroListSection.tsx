"use client";

import { useState } from "react";
import { ClipboardCopy, Eye, EyeOff, Link2, RefreshCw, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  createRetroDownloadLinksAction,
  deleteRetroAction,
  regenerateRetroDownloadLinkAction,
  setRetroHiddenAction,
  type RetroAdminRow,
} from "@/app/admin/_actions/operations";
import { formatBytes } from "@/domain/retro/rules";
import { copyToClipboard } from "../hackathon/copyToClipboard";

interface RetroListSectionProps {
  retros: readonly RetroAdminRow[];
  onChanged: () => Promise<void>;
}

const pad = (n: number) => String(n).padStart(2, "0");

/** ISO 시각을 "12.17 14:05" (KST)로 */
function shortTime(iso: string | null): string {
  if (!iso) return "-";
  return new Intl.DateTimeFormat("ko-KR", {
    timeZone: "Asia/Seoul",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(new Date(iso));
}

/** 공개 사이트 주소 (어드민 서브도메인이면 admin.을 뺌) */
function publicOrigin(): string {
  return typeof window === "undefined" ? "" : window.location.origin.replace("//admin.", "//");
}

/** 본인에게 보낼 개인 회고 링크 */
function myRetroUrl(token: string): string {
  return `${publicOrigin()}/reflection/mine/${token}`;
}

/**
 * 제출 목록. 회고 보기 · 개인 링크 복사 · 트리에서 숨기기/다시 보이기 · 완전히 삭제
 */
export function RetroListSection({ retros, onChanged }: RetroListSectionProps) {
  const [viewing, setViewing] = useState<RetroAdminRow | null>(null);
  const [deleting, setDeleting] = useState<RetroAdminRow | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [regenerating, setRegenerating] = useState<RetroAdminRow | null>(null);
  const [creatingLinks, setCreatingLinks] = useState(false);

  const missingLinks = retros.filter((r) => !r.downloadToken).length;

  const createLinks = async () => {
    setCreatingLinks(true);
    try {
      const { created } = await createRetroDownloadLinksAction();
      toast.success(`개인 링크 ${created}개를 만들었어요.`);
      await onChanged();
    } catch (error) {
      console.error("[retro-admin] create links", error);
      toast.error("개인 링크를 만들지 못했습니다.");
    } finally {
      setCreatingLinks(false);
    }
  };

  const copyAllLinks = () => {
    const lines: string[] = [];
    for (const retro of retros) {
      if (retro.downloadToken) lines.push(`${retro.name}\t${myRetroUrl(retro.downloadToken)}`);
    }
    void copyToClipboard(lines.join("\n"), `${lines.length}명의 개인 링크를 복사했어요. (이름 탭 링크)`);
  };

  const confirmRegenerate = async () => {
    if (!regenerating) return;
    const target = regenerating;
    setBusyId(target.id);
    try {
      await regenerateRetroDownloadLinkAction(target.id);
      toast.success(`${target.name} 개인 링크를 새로 만들었어요. 예전 링크는 이제 열리지 않아요.`);
      setRegenerating(null);
      await onChanged();
    } catch (error) {
      console.error("[retro-admin] regenerate link", error);
      toast.error("개인 링크를 새로 만들지 못했습니다.");
    } finally {
      setBusyId(null);
    }
  };

  const toggleHidden = async (retro: RetroAdminRow) => {
    setBusyId(retro.id);
    try {
      await setRetroHiddenAction(retro.id, !retro.hidden);
      toast.success(retro.hidden ? `${retro.name} 회고를 트리에 다시 달았어요.` : `${retro.name} 회고를 트리에서 숨겼어요.`);
      await onChanged();
    } catch (error) {
      console.error("[retro-admin] hide", error);
      toast.error("바꾸지 못했습니다.");
    } finally {
      setBusyId(null);
    }
  };

  const confirmDelete = async () => {
    if (!deleting) return;
    const target = deleting;
    setBusyId(target.id);
    try {
      await deleteRetroAction(target.id);
      toast.success(`${target.name} 회고를 삭제했어요.`);
      setDeleting(null);
      await onChanged();
    } catch (error) {
      console.error("[retro-admin] delete", error);
      toast.error("삭제하지 못했습니다.");
    } finally {
      setBusyId(null);
    }
  };

  if (retros.length === 0) {
    return (
      <Card>
        <CardContent className="py-10 text-center text-sm text-muted-foreground">아직 제출된 회고가 없어요.</CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>개인 다운로드 링크</CardTitle>
          <CardDescription>
            본인 회고를 보고 HTML로 내려받는 링크예요. 링크를 아는 사람은 누구나 열 수 있으니 본인에게만 DM으로 보내 주세요.
            다시 보기 기한이 지나면 같이 막혀요.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center gap-2">
          <Button disabled={creatingLinks || missingLinks === 0} onClick={() => void createLinks()}>
            <Link2 /> {missingLinks > 0 ? `개인 링크 만들기 (${missingLinks}개 없음)` : "모두 만들었어요"}
          </Button>
          <Button variant="outline" disabled={retros.length === missingLinks} onClick={copyAllLinks}>
            <ClipboardCopy /> 전체 복사 (이름·링크)
          </Button>
        </CardContent>
      </Card>
      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-16">No.</TableHead>
                <TableHead>이름</TableHead>
                <TableHead>키워드</TableHead>
                <TableHead className="w-20 text-right">크기</TableHead>
                <TableHead className="w-28">제출</TableHead>
                <TableHead className="w-28">수정</TableHead>
                <TableHead className="w-48 text-right">관리</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {retros.map((retro) => (
                <TableRow key={retro.id} className={retro.hidden ? "opacity-60" : undefined}>
                  <TableCell className="font-mono">{retro.no != null ? pad(retro.no) : "-"}</TableCell>
                  <TableCell className="font-medium">
                    {retro.name || "(이름 없음)"}
                    {retro.hidden && <Badge variant="secondary" className="ml-2">숨김</Badge>}
                  </TableCell>
                  <TableCell className="text-muted-foreground">{retro.keywords.map((k) => `#${k}`).join(" ")}</TableCell>
                  <TableCell className="text-right tabular-nums">{retro.htmlBytes != null ? formatBytes(retro.htmlBytes) : "-"}</TableCell>
                  <TableCell className="tabular-nums text-muted-foreground">{shortTime(retro.submittedAt)}</TableCell>
                  <TableCell className="tabular-nums text-muted-foreground">{shortTime(retro.updatedAt)}</TableCell>
                  <TableCell>
                    <div className="flex justify-end gap-1">
                      <Button variant="outline" size="sm" onClick={() => setViewing(retro)}>보기</Button>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label="개인 링크 복사"
                        title={retro.downloadToken ? "개인 링크 복사" : "개인 링크를 먼저 만들어 주세요"}
                        disabled={!retro.downloadToken}
                        onClick={() => retro.downloadToken && void copyToClipboard(myRetroUrl(retro.downloadToken), `${retro.name} 개인 링크를 복사했어요.`)}
                      >
                        <Link2 />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label="개인 링크 새로 만들기"
                        title="개인 링크 새로 만들기 (예전 링크 막기)"
                        disabled={!retro.downloadToken || busyId === retro.id}
                        onClick={() => setRegenerating(retro)}
                      >
                        <RefreshCw />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label={retro.hidden ? "트리에 다시 보이기" : "트리에서 숨기기"}
                        title={retro.hidden ? "트리에 다시 보이기" : "트리에서 숨기기"}
                        disabled={busyId === retro.id}
                        onClick={() => void toggleHidden(retro)}
                      >
                        {retro.hidden ? <Eye /> : <EyeOff />}
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label="삭제"
                        title="삭제"
                        className="text-destructive hover:text-destructive"
                        disabled={busyId === retro.id}
                        onClick={() => setDeleting(retro)}
                      >
                        <Trash2 />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>

        <Dialog open={viewing !== null} onOpenChange={(open) => !open && setViewing(null)}>
          <DialogContent className="flex h-[90vh] max-w-[min(1200px,95vw)] flex-col gap-3 p-4 sm:max-w-[min(1200px,95vw)]">
            {viewing && (
              <>
                <DialogHeader>
                  <DialogTitle>
                    {viewing.no != null ? `No.${pad(viewing.no)} · ` : ""}{viewing.name}
                  </DialogTitle>
                  <DialogDescription>{viewing.keywords.map((k) => `#${k}`).join(" ")}</DialogDescription>
                </DialogHeader>
                {/* allow-same-origin 없이 열어서 회고 안 스크립트가 어드민에 손대지 못하게 함 */}
                <iframe
                  className="min-h-0 w-full flex-1 rounded-md border"
                  title={`${viewing.name} 회고`}
                  src={`/reflection/${viewing.id}/raw`}
                  sandbox="allow-scripts allow-popups"
                  referrerPolicy="no-referrer"
                />
              </>
            )}
          </DialogContent>
        </Dialog>

        <Dialog open={regenerating !== null} onOpenChange={(open) => !open && setRegenerating(null)}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{regenerating?.name} 개인 링크를 새로 만들까요?</DialogTitle>
              <DialogDescription>
                링크가 다른 사람에게 잘못 갔을 때 써요. 예전 링크는 바로 열리지 않고, 새 링크를 다시 보내야 해요.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button variant="outline" onClick={() => setRegenerating(null)}>취소</Button>
              <Button disabled={busyId !== null} onClick={() => void confirmRegenerate()}>새로 만들기</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <Dialog open={deleting !== null} onOpenChange={(open) => !open && setDeleting(null)}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{deleting?.name} 회고를 삭제할까요?</DialogTitle>
              <DialogDescription>
                HTML 본문까지 모두 지워지고 되돌릴 수 없어요. 잠깐 트리에서 빼기만 하려면 숨기기를 쓰세요.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button variant="outline" onClick={() => setDeleting(null)}>취소</Button>
              <Button variant="destructive" disabled={busyId !== null} onClick={() => void confirmDelete()}>삭제</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </Card>
    </div>
  );
}
