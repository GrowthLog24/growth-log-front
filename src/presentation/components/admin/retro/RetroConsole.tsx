"use client";

import { useCallback, useEffect, useState } from "react";
import { Loader2, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { getRetroAdminDataAction, type RetroAdminData } from "@/app/admin/_actions/operations";
import { checkRetroSubmissions, mergeParticipants, parseParticipantText } from "@/domain/retro/admin";
import { RetroSettingsSection } from "./RetroSettingsSection";
import { RetroListSection } from "./RetroListSection";
import { RetroParticipantsSection } from "./RetroParticipantsSection";

/**
 * /admin/reflection 송년회 회고 트리 운영 콘솔.
 * 제출 설정 · 제출 목록(숨기기·삭제) · 미제출자 확인을 탭으로 나눕니다.
 */
export function RetroConsole() {
  const [data, setData] = useState<RetroAdminData | null>(null);
  const [failed, setFailed] = useState(false);
  const [loading, setLoading] = useState(true);

  const reload = useCallback(async () => {
    setLoading(true);
    try {
      setData(await getRetroAdminDataAction());
      setFailed(false);
    } catch (error) {
      console.error("[retro-admin] load", error);
      setFailed(true);
      toast.error("회고 데이터를 불러오지 못했습니다.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  const participants = data
    ? mergeParticipants(data.attendees, parseParticipantText(data.settings.participantText))
    : [];
  const visible = data ? data.retros.filter((r) => !r.hidden) : [];
  const check = checkRetroSubmissions(participants, visible.map((r) => ({ id: r.id, name: r.name })));
  const missingCount = check.rows.filter((row) => !row.retroId).length;

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-foreground">송년회 회고 트리</h1>
          <p className="text-sm text-muted-foreground">
            6기 12월 정기모임(2026.12.19) · 제출 코드·이름은 이 화면에서만 볼 수 있어요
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
        <Tabs defaultValue="list">
          <TabsList className="flex h-auto w-full flex-wrap justify-start">
            <TabsTrigger value="list">제출 목록 ({visible.length}{data.retros.length > visible.length ? ` · 숨김 ${data.retros.length - visible.length}` : ""})</TabsTrigger>
            <TabsTrigger value="participants">
              미제출자 확인{participants.length > 0 ? ` (${missingCount}/${participants.length})` : ""}
            </TabsTrigger>
            <TabsTrigger value="settings">제출 설정{data.settings.accepting ? "" : " · 닫힘"}</TabsTrigger>
          </TabsList>
          <TabsContent value="list">
            <RetroListSection retros={data.retros} onChanged={reload} />
          </TabsContent>
          <TabsContent value="participants">
            <RetroParticipantsSection data={data} participants={participants} check={check} onChanged={reload} />
          </TabsContent>
          <TabsContent value="settings">
            <RetroSettingsSection data={data} onChanged={reload} />
          </TabsContent>
        </Tabs>
      )}
    </div>
  );
}
