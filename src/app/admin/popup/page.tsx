"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Loader2, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { siteConfigRepository } from "@/infrastructure/repositories/siteConfigRepository";
import { siteConfigAdminRepository } from "@/infrastructure/repositories/admin/siteConfigAdminRepository";
import { HomePopupCard } from "@/presentation/components/sections/HomePopup";
import {
  EMPTY_HOME_POPUP,
  HOME_POPUP_BODY_MAX_LENGTH,
  HOME_POPUP_BUTTON_LINK_MAX_LENGTH,
  HOME_POPUP_BUTTON_TEXT_MAX_LENGTH,
  HOME_POPUP_TITLE_MAX_LENGTH,
  parseHomePopupInput,
  type HomePopupInput,
} from "@/domain/popup/rules";

/**
 * 홈 팝업 설정 페이지
 * 홈페이지에 띄우는 안내 팝업(제목·본문·버튼)과 표시 여부를 관리합니다.
 */
export default function AdminPopupPage() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [popup, setPopup] = useState<HomePopupInput>(EMPTY_HOME_POPUP);

  useEffect(() => {
    const fetchData = async () => {
      const data = await siteConfigRepository.getHomePopup();
      if (data) setPopup(data);
      setLoading(false);
    };
    fetchData();
  }, []);

  const update = <K extends keyof HomePopupInput>(key: K, value: HomePopupInput[K]) => {
    setPopup((prev) => ({ ...prev, [key]: value }));
  };

  const handleSave = async () => {
    const parsed = parseHomePopupInput(popup);
    if (!parsed.ok) {
      toast.error(parsed.error);
      return;
    }

    setSaving(true);
    try {
      const result = await siteConfigAdminRepository.updateHomePopup(parsed.value);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      setPopup(parsed.value);
      toast.success(
        parsed.value.enabled ? "저장했습니다. 홈에 팝업이 표시됩니다." : "저장했습니다. 팝업은 꺼져 있습니다."
      );
    } catch (error) {
      console.error("Failed to save home popup:", error);
      toast.error("팝업 저장에 실패했습니다.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="mx-auto grid max-w-5xl gap-6 lg:grid-cols-[1fr_360px]">
      <div className="space-y-6">
        {/* 표시 여부 */}
        <Card>
          <CardHeader>
            <CardTitle>팝업 표시</CardTitle>
            <CardDescription>
              켜고 저장하면 홈페이지에 접속할 때 팝업이 뜹니다. 방문자는 &quot;오늘 하루 보지
              않기&quot;로 자정까지 숨길 수 있습니다.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex items-center justify-between rounded-lg border p-4">
              <div>
                <Label htmlFor="popup-enabled" className="text-base font-medium">
                  홈에 팝업 띄우기
                </Label>
                <p className="mt-1 text-sm text-muted-foreground">
                  {popup.enabled ? "켜짐 — 저장하면 홈에 표시됩니다." : "꺼짐 — 홈에 표시되지 않습니다."}
                </p>
              </div>
              <Switch
                id="popup-enabled"
                checked={popup.enabled}
                onCheckedChange={(checked) => update("enabled", checked)}
              />
            </div>
          </CardContent>
        </Card>

        {/* 내용 */}
        <Card>
          <CardHeader>
            <CardTitle>팝업 내용</CardTitle>
            <CardDescription>제목과 본문은 입력한 줄바꿈 그대로 표시됩니다.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="space-y-2">
              <Label htmlFor="popup-title">제목 (필수)</Label>
              <Input
                id="popup-title"
                value={popup.title}
                maxLength={HOME_POPUP_TITLE_MAX_LENGTH}
                onChange={(e) => update("title", e.target.value)}
                placeholder="예: 그로스로그 7기 모집 중!"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="popup-body">본문</Label>
              <Textarea
                id="popup-body"
                rows={5}
                value={popup.body}
                maxLength={HOME_POPUP_BODY_MAX_LENGTH}
                onChange={(e) => update("body", e.target.value)}
                placeholder={"예: AI와 함께 성장할 7기 멤버를 찾습니다.\n모집 기간: 1월 1일 ~ 1월 31일"}
              />
              <p className="text-right text-xs text-muted-foreground">
                {popup.body.length} / {HOME_POPUP_BODY_MAX_LENGTH}
              </p>
            </div>

            <div className="space-y-4 rounded-lg border p-4">
              <div>
                <h4 className="font-medium">버튼</h4>
                <p className="text-sm text-muted-foreground">
                  비워 두면 버튼 없이 표시됩니다. https:// 주소는 새 탭으로 열립니다.
                </p>
              </div>
              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="popup-button-text">버튼 문구</Label>
                  <Input
                    id="popup-button-text"
                    value={popup.buttonText}
                    maxLength={HOME_POPUP_BUTTON_TEXT_MAX_LENGTH}
                    onChange={(e) => update("buttonText", e.target.value)}
                    placeholder="예: 7기 지원하기"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="popup-button-link">링크</Label>
                  <Input
                    id="popup-button-link"
                    value={popup.buttonLink}
                    maxLength={HOME_POPUP_BUTTON_LINK_MAX_LENGTH}
                    onChange={(e) => update("buttonLink", e.target.value)}
                    placeholder="예: /recruit 또는 https://..."
                  />
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        <div className="flex justify-end">
          <Button onClick={handleSave} disabled={saving}>
            {saving ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                저장 중...
              </>
            ) : (
              <>
                <Save className="mr-2 h-4 w-4" />
                저장
              </>
            )}
          </Button>
        </div>
      </div>

      {/* 미리보기 */}
      <div className="lg:sticky lg:top-6 lg:self-start">
        <p className="mb-2 text-sm font-medium text-muted-foreground">미리보기</p>
        <div className="rounded-xl bg-black/50 p-6">
          <div className="pointer-events-none overflow-hidden rounded-2xl bg-white shadow-xl">
            {popup.title.trim() ? (
              <HomePopupCard popup={popup} />
            ) : (
              <p className="px-6 py-12 text-center text-sm text-gray-2">제목을 입력하면 미리보기가 표시됩니다.</p>
            )}
            <div className="flex border-t border-gray-5 text-sm" aria-hidden="true">
              <span className="flex-1 py-3.5 text-center text-gray-2">오늘 하루 보지 않기</span>
              <span className="w-px bg-gray-5" />
              <span className="flex-1 py-3.5 text-center font-medium text-gray-black">닫기</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
