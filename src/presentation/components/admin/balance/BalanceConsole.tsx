"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Loader2, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { getBalanceAdminDataAction, type BalanceAdminData } from "@/app/admin/_actions/balance";
import { BalanceProgressSection } from "./BalanceProgressSection";
import { BalanceQuestionsSection } from "./BalanceQuestionsSection";

/** 진행 현황을 다시 읽는 간격 */
const POLL_MS = 2000;

/**
 * /admin/balance 송년회 밸런스게임 운영 콘솔.
 * 진행(현재 질문·실시간 표·이전/다음/초기화·투표 받기·진행자 코드)과 질문 편집을 탭으로 나눕니다.
 */
export function BalanceConsole() {
  const [data, setData] = useState<BalanceAdminData | null>(null);
  // 서버 시각 - 이 기기 시각. 타이머 남은 시간을 서버 기준으로 맞춥니다
  const [clockOffset, setClockOffset] = useState(0);
  const [failed, setFailed] = useState(false);
  const [loading, setLoading] = useState(true);
  const inFlight = useRef(false);

  const reload = useCallback(async (silent = false) => {
    if (inFlight.current) return;
    inFlight.current = true;
    if (!silent) setLoading(true);
    try {
      const next = await getBalanceAdminDataAction();
      setData(next);
      setClockOffset(next.serverNow - Date.now());
      setFailed(false);
    } catch (error) {
      console.error("[balance-admin] load", error);
      setFailed(true);
      if (!silent) toast.error("밸런스게임 데이터를 불러오지 못했습니다.");
    } finally {
      inFlight.current = false;
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    void reload();
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") void reload(true);
    }, POLL_MS);
    return () => clearInterval(timer);
  }, [reload]);

  const refresh = useCallback(() => reload(true), [reload]);

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-foreground">송년회 밸런스게임</h1>
          <p className="text-sm text-muted-foreground">
            6기 12월 정기모임(2026.12.19) · 표 수는 {POLL_MS / 1000}초마다 새로 읽어요
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={() => void reload()} disabled={loading}>
          {loading ? <Loader2 className="animate-spin" /> : <RefreshCw />}
          새로고침
        </Button>
      </header>

      {!data && loading && (
        <Card>
          <CardContent className="flex items-center gap-2 py-10 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin" /> 불러오는 중…
          </CardContent>
        </Card>
      )}
      {!data && !loading && failed && (
        <Card>
          <CardContent className="py-10 text-sm text-muted-foreground">
            불러오지 못했어요. 권한(운영 그룹)과 네트워크를 확인하고 새로고침해 주세요.
          </CardContent>
        </Card>
      )}

      {data && (
        <Tabs defaultValue="progress">
          <TabsList className="flex h-auto w-full flex-wrap justify-start">
            <TabsTrigger value="progress">
              진행 (Q{data.index + 1}/{data.questions.length}
              {data.accepting ? "" : " · 투표 닫힘"})
            </TabsTrigger>
            <TabsTrigger value="questions">질문 편집 ({data.questions.length})</TabsTrigger>
          </TabsList>
          <TabsContent value="progress">
            <BalanceProgressSection data={data} clockOffset={clockOffset} onChanged={refresh} />
          </TabsContent>
          <TabsContent value="questions">
            {/* 서버의 질문이 바뀌었을 때만 편집 칸을 새로 채웁니다 (2초 폴링으로 입력 중인 글이 지워지지 않게) */}
            <BalanceQuestionsSection key={JSON.stringify(data.questions)} data={data} onChanged={refresh} />
          </TabsContent>
        </Tabs>
      )}
    </div>
  );
}
