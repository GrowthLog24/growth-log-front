"use client";

import { useState } from "react";
import { ChevronLeft, ChevronRight, Copy, ExternalLink, Play, Plus, RotateCcw, Square } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  controlBalanceAction,
  saveBalanceStageSecsAction,
  saveBalanceHostCodeAction,
  setBalanceAcceptingAction,
  type BalanceAdminData,
} from "@/app/admin/_actions/balance";
import { formatCountdown, percent, type BalanceHostAction } from "@/domain/balance/rules";
import {
  BALANCE_EXTEND_SEC,
  BALANCE_STAGE_MAX_SEC,
  BALANCE_STAGE_MIN_SEC,
  BALANCE_STAGES,
  totalStageSec,
} from "@/domain/balance/stages";
import { useCountdown } from "@/presentation/components/balance/useBalanceState";
import { copyToClipboard } from "../hackathon/copyToClipboard";

interface BalanceProgressSectionProps {
  data: BalanceAdminData;
  /** 서버 시각 - 이 기기 시각 (ms) */
  clockOffset: number;
  onChanged: () => Promise<void>;
}

/**
 * 진행 탭: 지금 질문과 실시간 표, 이전/다음/전체 초기화, 투표 받기 스위치, 진행자 코드, 링크, 질문별 결과
 */
export function BalanceProgressSection({ data, clockOffset, onChanged }: BalanceProgressSectionProps) {
  const [busy, setBusy] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [hostCode, setHostCode] = useState(data.hostCode);
  const [stageInputs, setStageInputs] = useState(() => data.stageSecs.map(String));
  const { phase, remainingMs } = useCountdown(data.stage, data.endsAt, clockOffset);
  const stageNow = data.stage >= 0 ? BALANCE_STAGES[data.stage] : undefined;
  const stageNext = BALANCE_STAGES[data.stage + 1];
  const stageSecsChanged = stageInputs.some((v, i) => Number(v) !== data.stageSecs[i]);

  const current = data.questions[data.index];
  const counts = data.results[data.index] ?? { A: 0, B: 0 };
  const { a, b, total } = percent(counts);

  const run = async (task: () => Promise<void>, message: string, label: string) => {
    setBusy(true);
    try {
      await task();
      toast.success(message);
      await onChanged();
    } catch (error) {
      console.error(`[balance-admin] ${label}`, error);
      toast.error(label === "stage secs" && error instanceof Error ? error.message : "바꾸지 못했습니다.");
    } finally {
      setBusy(false);
    }
  };

  const control = (action: BalanceHostAction, message: string) =>
    run(() => controlBalanceAction(action), message, action);

  const saveStageSecs = () =>
    run(
      async () => {
        const res = await saveBalanceStageSecsAction(stageInputs.map(Number));
        if (res.error) throw new Error(res.error);
      },
      "단계별 시간을 저장했어요. 다음에 시작하는 단계부터 적용돼요.",
      "stage secs",
    );

  const origin = typeof window === "undefined" ? "" : window.location.origin.replace("//admin.", "//");
  const links = [
    { label: "발표 화면", url: `${origin}/balance/screen` },
    { label: "투표 (폰)", url: `${origin}/balance` },
  ];
  const codeSource = data.hostCode
    ? "어드민에서 정한 코드를 쓰는 중이에요."
    : data.envHostCodeConfigured
      ? "비워 두면 환경변수(BALANCE_HOST_CODE) 코드를 써요. 지금 그 코드를 쓰는 중이에요."
      : "코드가 없어서 발표 화면에서는 질문을 넘길 수 없어요. 이 화면의 버튼은 코드 없이 돼요.";

  return (
    <div className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-[2fr_1fr]">
        <Card>
          <CardHeader>
            <CardDescription>
              {data.round}판 · Q{data.index + 1} / {data.questions.length}
            </CardDescription>
            <CardTitle className="text-2xl">{current?.title ?? "-"}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="grid grid-cols-2 gap-3">
              {[
                { letter: "A", label: current?.a, pct: a, n: counts.A, tone: "bg-amber-100 text-amber-900" },
                { letter: "B", label: current?.b, pct: b, n: counts.B, tone: "bg-rose-100 text-rose-900" },
              ].map((side) => (
                <div key={side.letter} className={`rounded-lg p-4 ${side.tone}`}>
                  <p className="text-sm font-semibold">{side.letter}</p>
                  <p className="font-medium">{side.label ?? "-"}</p>
                  <p className="mt-2 text-3xl font-bold tabular-nums">{total ? `${side.pct}%` : "-"}</p>
                  <p className="text-sm tabular-nums">{side.n}표</p>
                </div>
              ))}
            </div>
            <p className="text-sm text-muted-foreground tabular-nums">{total}명 참여</p>
            <div className="space-y-3 rounded-lg border p-3">
              <div className="flex flex-wrap gap-1.5">
                {BALANCE_STAGES.map((stage, i) => {
                  const active = i === data.stage && phase === "running";
                  const done = i < data.stage || (i === data.stage && !active);
                  return (
                    <Badge key={stage.label} variant={active ? "default" : "outline"} className={done ? "opacity-50" : undefined}>
                      {done ? "✓ " : ""}
                      {stage.label} {formatCountdown((data.stageSecs[i] ?? stage.defaultSec) * 1000)}
                    </Badge>
                  );
                })}
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <div className="min-w-36">
                  <p className="text-xs text-muted-foreground">
                    {phase === "ready" && "토론 시작 전 · 투표 받는 중"}
                    {phase === "running" && `${stageNow?.label} 진행 중`}
                    {phase === "between" && `${stageNow?.label} 끝 · 다음 ${stageNext?.label}`}
                    {phase === "finished" && "토론 종료 · 투표 마감"}
                  </p>
                  <p className={`text-3xl font-bold tabular-nums ${phase === "running" && remainingMs <= 10_000 ? "text-destructive" : ""}`}>
                    {phase === "running" ? formatCountdown(remainingMs) : phase === "finished" ? "끝" : "-"}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button
                    disabled={busy || phase === "running" || !stageNext}
                    onClick={() => void control("start", `${stageNext?.label}을 시작했어요.`)}
                  >
                    <Play /> {stageNext ? `${stageNext.label} 시작` : "모든 단계 끝"}
                  </Button>
                  <Button variant="outline" disabled={busy || data.stage < 0} onClick={() => void control("extend", `${BALANCE_EXTEND_SEC}초 늘렸어요.`)}>
                    <Plus /> {BALANCE_EXTEND_SEC}초
                  </Button>
                  <Button variant="outline" disabled={busy || phase !== "running"} onClick={() => void control("stop", "이 단계를 끝냈어요.")}>
                    <Square /> 이 단계 끝내기
                  </Button>
                </div>
              </div>
              <p className="text-xs text-muted-foreground">
                투표는 질문이 뜬 때부터 마지막 단계(B팀 반박)가 끝날 때까지 받아요. 마지막 단계에서 +{BALANCE_EXTEND_SEC}초를 누르면 다시 열려요.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                disabled={busy || data.index === 0}
                onClick={() => void control("prev", "이전 질문으로 돌아갔어요.")}
              >
                <ChevronLeft /> 이전
              </Button>
              <Button
                disabled={busy || data.index >= data.questions.length - 1}
                onClick={() => void control("next", "다음 질문으로 넘겼어요.")}
              >
                다음 <ChevronRight />
              </Button>
              <Button variant="ghost" className="ml-auto text-destructive hover:text-destructive" disabled={busy} onClick={() => setConfirmReset(true)}>
                <RotateCcw /> 전체 초기화
              </Button>
            </div>
          </CardContent>
        </Card>

        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>투표 받기</CardTitle>
              <CardDescription>끄면 폰에 &quot;지금은 투표 시간이 아니에요&quot;가 뜨고 표를 막아요.</CardDescription>
            </CardHeader>
            <CardContent className="flex items-center justify-between gap-4">
              <Label htmlFor="balance-accepting" className="text-base">
                {data.accepting ? "받는 중" : "닫힘"}
              </Label>
              <Switch
                id="balance-accepting"
                checked={data.accepting}
                disabled={busy}
                onCheckedChange={(checked) =>
                  void run(() => setBalanceAcceptingAction(checked), checked ? "투표를 열었어요." : "투표를 닫았어요.", "accepting")
                }
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>단계별 시간</CardTitle>
              <CardDescription>
                한 판 토론 {formatCountdown(totalStageSec(stageInputs.map((v) => Number(v) || 0)) * 1000)} + 진행 시간. 다음에 시작하는 단계부터 적용돼요.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              {BALANCE_STAGES.map((stage, i) => (
                <div key={stage.label} className="flex items-center gap-2">
                  <Label htmlFor={`balance-stage-${i}`} className="w-20 shrink-0">
                    {stage.label}
                  </Label>
                  <Input
                    id={`balance-stage-${i}`}
                    type="number"
                    inputMode="numeric"
                    min={BALANCE_STAGE_MIN_SEC}
                    max={BALANCE_STAGE_MAX_SEC}
                    step={5}
                    className="w-24"
                    value={stageInputs[i] ?? ""}
                    onChange={(e) => setStageInputs((prev) => prev.map((v, j) => (j === i ? e.target.value : v)))}
                  />
                  <span className="text-sm text-muted-foreground">초</span>
                </div>
              ))}
              <div className="flex items-center gap-2 pt-1">
                <Button disabled={busy || !stageSecsChanged} onClick={() => void saveStageSecs()}>
                  저장
                </Button>
                <span className="text-xs text-muted-foreground">
                  {BALANCE_STAGE_MIN_SEC}~{BALANCE_STAGE_MAX_SEC}초
                </span>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>진행자 코드</CardTitle>
              <CardDescription>발표 화면에서 Space(다음 단계 시작) · +(30초 연장) · ← →(질문 이동) 키나 버튼을 쓸 때 처음 한 번 넣는 코드예요.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              <div className="flex gap-2">
                <Input value={hostCode} maxLength={40} autoComplete="off" onChange={(e) => setHostCode(e.target.value)} placeholder="예) balance2026" />
                <Button
                  disabled={busy || hostCode.trim() === data.hostCode}
                  onClick={() =>
                    void run(
                      () => saveBalanceHostCodeAction(hostCode),
                      hostCode.trim() ? "진행자 코드를 저장했어요." : "진행자 코드를 비웠어요.",
                      "host code",
                    )
                  }
                >
                  저장
                </Button>
              </div>
              <p className="text-xs text-muted-foreground">{codeSource} 대소문자를 구분해요.</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>링크</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {links.map(({ label, url }) => (
                <div key={label} className="flex items-center gap-2">
                  <span className="w-20 shrink-0 text-sm font-medium">{label}</span>
                  <code className="min-w-0 flex-1 truncate rounded bg-muted px-2 py-1 text-xs">{url}</code>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label={`${label} 주소 복사`}
                    onClick={() => void copyToClipboard(url, `${label} 주소를 복사했어요.`)}
                  >
                    <Copy />
                  </Button>
                  <Button variant="ghost" size="icon-sm" asChild aria-label={`${label} 열기`}>
                    <a href={url} target="_blank" rel="noreferrer">
                      <ExternalLink />
                    </a>
                  </Button>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{data.round}판 질문별 결과</CardTitle>
          <CardDescription>전체 초기화하면 새 판이 시작돼요. 이전 판의 표는 지워지지 않고 이 표에서만 빠져요.</CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-14">No.</TableHead>
                <TableHead>질문</TableHead>
                <TableHead className="w-48">A</TableHead>
                <TableHead className="w-48">B</TableHead>
                <TableHead className="w-20 text-right">참여</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.questions.map((q, i) => {
                const r = data.results[i] ?? { A: 0, B: 0 };
                const p = percent(r);
                return (
                  <TableRow key={q.id} className={i === data.index ? "bg-muted/60" : undefined}>
                    <TableCell className="font-mono">
                      {i + 1}
                      {i === data.index && <Badge className="ml-2">지금</Badge>}
                    </TableCell>
                    <TableCell className="font-medium">{q.title}</TableCell>
                    <TableCell className="text-muted-foreground">
                      {q.a} <span className="tabular-nums">· {r.A}{p.total ? ` (${p.a}%)` : ""}</span>
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {q.b} <span className="tabular-nums">· {r.B}{p.total ? ` (${p.b}%)` : ""}</span>
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{p.total}</TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Dialog open={confirmReset} onOpenChange={setConfirmReset}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>전체 초기화할까요?</DialogTitle>
            <DialogDescription>
              새 판을 시작해서 1번 질문부터 0표로 다시 셉니다. 지금 판의 표는 화면에서 빠져요. 리허설이 끝난 뒤 한 번 눌러 주세요.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmReset(false)}>취소</Button>
            <Button
              variant="destructive"
              disabled={busy}
              onClick={() => {
                setConfirmReset(false);
                void control("reset", "새 판을 시작했어요. 1번 질문부터예요.");
              }}
            >
              초기화
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
