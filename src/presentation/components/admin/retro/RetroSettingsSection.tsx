"use client";

import { useState } from "react";
import { Copy, ExternalLink } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { saveRetroSettingsAction, type RetroAdminData } from "@/app/admin/_actions/operations";
import { copyToClipboard } from "../hackathon/copyToClipboard";
import { formatKstDeadline, isoToKstInput, kstInputToIso } from "@/domain/retro/time";

interface RetroSettingsSectionProps {
  data: RetroAdminData;
  onChanged: () => Promise<void>;
}

/**
 * 제출 받기 스위치와 제출 코드, 공유 링크
 */
export function RetroSettingsSection({ data, onChanged }: RetroSettingsSectionProps) {
  const [code, setCode] = useState(data.settings.submitCode);
  const [deadlineInput, setDeadlineInput] = useState(data.settings.deadline ? isoToKstInput(data.settings.deadline) : "");
  const [viewUntilInput, setViewUntilInput] = useState(data.settings.viewUntil ? isoToKstInput(data.settings.viewUntil) : "");
  const [saving, setSaving] = useState(false);
  const { settings, settingsSaved, envCodeConfigured } = data;

  const save = async (patch: Parameters<typeof saveRetroSettingsAction>[0], message: string) => {
    setSaving(true);
    try {
      await saveRetroSettingsAction(patch);
      toast.success(message);
      await onChanged();
    } catch (error) {
      console.error("[retro-admin] save settings", error);
      toast.error("저장하지 못했습니다.");
    } finally {
      setSaving(false);
    }
  };

  const origin = typeof window === "undefined" ? "" : window.location.origin.replace("//admin.", "//");
  const writeUrl = `${origin}/reflection/write`;
  const treeUrl = `${origin}/reflection`;

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle>제출 받기</CardTitle>
          <CardDescription>끄거나 마감 시각이 지나면 제출을 막아요. 트리는 그대로 보여요.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          {!settingsSaved && (
            <p className="rounded-md bg-muted px-3 py-2 text-sm text-muted-foreground">
              아직 이 화면에서 저장한 적이 없어서{" "}
              {envCodeConfigured ? "환경변수(RETRO_SUBMIT_CODE) 코드로 받는 중이에요." : "제출을 받지 않는 중이에요 (코드 없음)."}
              {" "}아래에서 코드를 저장하면 그때부터 이 설정을 따라요.
            </p>
          )}
          <div className="flex items-center justify-between gap-4">
            <Label htmlFor="retro-accepting" className="text-base">제출 받는 중</Label>
            <Switch
              id="retro-accepting"
              checked={settingsSaved ? settings.accepting : false}
              disabled={saving || (!settingsSaved && !code.trim())}
              onCheckedChange={(checked) =>
                void save(settingsSaved ? { accepting: checked } : { accepting: checked, submitCode: code }, checked ? "제출을 열었어요." : "제출을 닫았어요.")
              }
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="retro-code">제출 코드</Label>
            <div className="flex gap-2">
              <Input id="retro-code" value={code} maxLength={40} autoComplete="off" onChange={(e) => setCode(e.target.value)} placeholder="예) tree2026" />
              <Button
                disabled={saving || !code.trim() || (settingsSaved && code.trim() === settings.submitCode)}
                onClick={() => void save(settingsSaved ? { submitCode: code } : { submitCode: code, accepting: true }, "제출 코드를 저장했어요.")}
              >
                저장
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">대소문자·앞뒤 공백은 구분하지 않아요. 단톡방 공지에 이 코드를 같이 적어 주세요.</p>
          </div>
          <div className="space-y-2">
            <Label htmlFor="retro-deadline">제출 마감 (한국 시간)</Label>
            <div className="flex flex-wrap gap-2">
              <Input
                id="retro-deadline"
                type="datetime-local"
                className="w-auto"
                value={deadlineInput}
                onChange={(e) => setDeadlineInput(e.target.value)}
              />
              <Button
                disabled={saving || !settingsSaved || !deadlineInput || kstInputToIso(deadlineInput) === settings.deadline}
                onClick={() => {
                  const iso = kstInputToIso(deadlineInput);
                  if (iso) void save({ deadline: iso }, `마감을 ${formatKstDeadline(iso)}로 저장했어요.`);
                }}
              >
                저장
              </Button>
              {settings.deadline && (
                <Button
                  variant="ghost"
                  disabled={saving}
                  onClick={() => {
                    setDeadlineInput("");
                    void save({ deadline: null }, "마감 시각을 지웠어요.");
                  }}
                >
                  마감 없애기
                </Button>
              )}
            </div>
            <p className="text-xs text-muted-foreground">
              {settings.deadline
                ? `지금 마감: ${formatKstDeadline(settings.deadline)}. 트리·작성 화면에 남은 시간이 보이고, 지나면 제출을 막아요.`
                : !settingsSaved
                  ? "제출 코드를 먼저 저장하면 마감 시각을 정할 수 있어요."
                  : "마감 없이 스위치로만 닫는 중이에요."}
            </p>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>다시 보기 기한</CardTitle>
          <CardDescription>
            이 시각까지 트리·회고 보기·개인 다운로드 링크가 열려 있어요. 지나면 &quot;다시 보기 기간이 끝났어요&quot; 안내만 보여요 (운영진은 계속 볼 수 있어요).
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          <Label htmlFor="retro-view-until">다시 보기 기한 (한국 시간)</Label>
          <div className="flex flex-wrap gap-2">
            <Input
              id="retro-view-until"
              type="datetime-local"
              className="w-auto"
              value={viewUntilInput}
              onChange={(e) => setViewUntilInput(e.target.value)}
            />
            <Button
              disabled={saving || !viewUntilInput || kstInputToIso(viewUntilInput) === settings.viewUntil}
              onClick={() => {
                const iso = kstInputToIso(viewUntilInput);
                if (iso) void save({ viewUntil: iso }, `다시 보기 기한을 ${formatKstDeadline(iso)}로 저장했어요.`);
              }}
            >
              저장
            </Button>
            {settings.viewUntil && (
              <Button
                variant="ghost"
                disabled={saving}
                onClick={() => {
                  setViewUntilInput("");
                  void save({ viewUntil: null }, "다시 보기 기한을 없앴어요.");
                }}
              >
                기한 없애기
              </Button>
            )}
          </div>
          <p className="text-xs text-muted-foreground">
            {settings.viewUntil
              ? `지금 기한: ${isoToKstInput(settings.viewUntil).slice(0, 4)}년 ${formatKstDeadline(settings.viewUntil)}${settingsSaved ? "" : " (기본값)"}`
              : "기한 없이 계속 열어 두는 중이에요."}
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>링크</CardTitle>
          <CardDescription>작성 링크는 공지에, 트리는 행사 당일 프로젝터에 띄워요.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {[
            { label: "회고 작성", url: writeUrl },
            { label: "회고 트리", url: treeUrl },
          ].map(({ label, url }) => (
            <div key={label} className="flex items-center gap-2">
              <span className="w-20 shrink-0 text-sm font-medium">{label}</span>
              <code className="min-w-0 flex-1 truncate rounded bg-muted px-2 py-1 text-xs">{url}</code>
              <Button variant="outline" size="icon-sm" aria-label={`${label} 링크 복사`} onClick={() => void copyToClipboard(url, "링크를 복사했어요.")}>
                <Copy />
              </Button>
              <Button variant="outline" size="icon-sm" aria-label={`${label} 열기`} asChild>
                <a href={url} target="_blank" rel="noopener noreferrer"><ExternalLink /></a>
              </Button>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
