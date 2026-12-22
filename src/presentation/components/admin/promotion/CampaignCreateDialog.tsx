"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createKnouCampaignAction } from "@/app/admin/_actions/promotion";
import { CAMPAIGN_KINDS, campaignLabel, type CampaignKind } from "@/domain/knouPromotion/records";

type CampaignCreateDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** 처음 채워 둘 기수 (보통 가장 최근 기수) */
  defaultCohort: number;
  /** 만든(또는 이미 있던) 홍보 묶음 ID로 호출합니다. */
  onCreated: (campaignId: string) => void;
};

const selectClass = "h-9 w-full rounded-md border bg-transparent px-2 text-sm";

/**
 * 홍보 묶음(몇 기 · 무슨 홍보) 만들기 다이얼로그.
 * 같은 기수·종류가 이미 있으면 새로 만들지 않고 그 묶음을 고릅니다. 차수는 묶음마다 1차부터 셉니다.
 */
export function CampaignCreateDialog({ open, onOpenChange, defaultCohort, onCreated }: CampaignCreateDialogProps) {
  const [cohort, setCohort] = useState(String(defaultCohort));
  const [kind, setKind] = useState<CampaignKind>("신입 모집");
  const [kindDetail, setKindDetail] = useState("");
  const [saving, setSaving] = useState(false);

  const cohortNumber = Number(cohort);
  const preview = Number.isInteger(cohortNumber) && cohortNumber > 0
    ? campaignLabel({ cohort: cohortNumber, kind, kindDetail: kindDetail.trim() })
    : "";

  const submit = async () => {
    setSaving(true);
    try {
      const id = await createKnouCampaignAction({ cohort, kind, kindDetail });
      toast.success(`'${preview}' 홍보 묶음을 골랐습니다.`);
      onCreated(id);
      onOpenChange(false);
    } catch (reason) {
      toast.error(reason instanceof Error && reason.message ? reason.message : "홍보 묶음을 만들지 못했습니다.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>새 홍보 묶음</DialogTitle>
          <DialogDescription>몇 기의 어떤 홍보인지 정합니다. 차수는 묶음마다 1차부터 다시 셉니다.</DialogDescription>
        </DialogHeader>

        <div className="grid gap-3">
          <div className="grid gap-1.5">
            <Label htmlFor="campaign-cohort" className="text-[11px] text-muted-foreground">기수</Label>
            <div className="flex items-center gap-2">
              <Input
                id="campaign-cohort"
                type="number"
                min={1}
                className="w-24"
                value={cohort}
                onChange={(event) => setCohort(event.target.value)}
              />
              <span className="text-sm">기</span>
            </div>
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="campaign-kind" className="text-[11px] text-muted-foreground">무슨 홍보</Label>
            <select
              id="campaign-kind"
              className={selectClass}
              value={kind}
              onChange={(event) => setKind(event.target.value as CampaignKind)}
            >
              {CAMPAIGN_KINDS.map((item) => (
                <option key={item} value={item}>{item}</option>
              ))}
            </select>
          </div>
          {kind === "기타" ? (
            <div className="grid gap-1.5">
              <Label htmlFor="campaign-detail" className="text-[11px] text-muted-foreground">기타 홍보 이름</Label>
              <Input
                id="campaign-detail"
                maxLength={50}
                placeholder="예: 그로스톡, 스터디 모집"
                value={kindDetail}
                onChange={(event) => setKindDetail(event.target.value)}
              />
            </div>
          ) : null}
          {preview ? <p className="text-xs text-muted-foreground">만들어질 묶음: <strong className="text-foreground">{preview}</strong></p> : null}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>취소</Button>
          <Button disabled={saving || !preview || (kind === "기타" && !kindDetail.trim())} onClick={() => void submit()}>
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            만들기
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
