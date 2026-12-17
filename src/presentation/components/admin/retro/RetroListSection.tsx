"use client";

import { useState } from "react";
import { Eye, EyeOff, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  deleteRetroAction,
  setRetroHiddenAction,
  type RetroAdminRow,
} from "@/app/admin/_actions/operations";
import { formatBytes } from "@/domain/retro/rules";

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

/**
 * 제출 목록. 회고 보기 · 트리에서 숨기기/다시 보이기 · 완전히 삭제
 */
export function RetroListSection({ retros, onChanged }: RetroListSectionProps) {
  const [viewing, setViewing] = useState<RetroAdminRow | null>(null);
  const [deleting, setDeleting] = useState<RetroAdminRow | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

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
              <TableHead className="w-40 text-right">관리</TableHead>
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
  );
}
