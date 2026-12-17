"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { saveRetroSettingsAction, type RetroAdminData } from "@/app/admin/_actions/operations";
import type { RetroParticipant, RetroSubmissionCheck } from "@/domain/retro/admin";
import { copyToClipboard } from "../hackathon/copyToClipboard";

interface RetroParticipantsSectionProps {
  data: RetroAdminData;
  participants: readonly RetroParticipant[];
  check: RetroSubmissionCheck;
  onChanged: () => Promise<void>;
}

const NO_MEETING = "__none__";

const label = (p: RetroParticipant) => (p.generation != null ? `${p.name} (${p.generation}기)` : p.name);

/**
 * 참여 명단(정기모임 출결 + 붙여넣기)과 제출한 이름을 비교해 미제출자를 보여 줍니다.
 */
export function RetroParticipantsSection({ data, participants, check, onChanged }: RetroParticipantsSectionProps) {
  const [meetingId, setMeetingId] = useState(data.settings.meetingId ?? NO_MEETING);
  const [text, setText] = useState(data.settings.participantText);
  const [saving, setSaving] = useState(false);

  const dirty = (meetingId === NO_MEETING ? null : meetingId) !== data.settings.meetingId || text !== data.settings.participantText;
  const missing = check.rows.filter((row) => !row.retroId);
  const submitted = check.rows.length - missing.length;

  const save = async () => {
    setSaving(true);
    try {
      await saveRetroSettingsAction({ meetingId: meetingId === NO_MEETING ? null : meetingId, participantText: text });
      toast.success("참여 명단을 저장했어요.");
      await onChanged();
    } catch (error) {
      console.error("[retro-admin] save participants", error);
      toast.error("저장하지 못했습니다.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
      <Card>
        <CardHeader>
          <CardTitle>참여 명단</CardTitle>
          <CardDescription>정기모임 출결(출석·지각) + 직접 붙여넣은 명단을 합쳐요. 같은 이름은 한 명으로 쳐요.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label>출결 회차</Label>
            <Select value={meetingId} onValueChange={setMeetingId}>
              <SelectTrigger className="w-full"><SelectValue placeholder="회차 고르기" /></SelectTrigger>
              <SelectContent>
                <SelectItem value={NO_MEETING}>쓰지 않음</SelectItem>
                {data.meetings.map((m) => <SelectItem key={m.id} value={m.id}>{m.title}</SelectItem>)}
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">
              {data.settings.meetingId ? `저장된 회차에서 ${data.attendees.length}명을 가져왔어요.` : "회차를 고르고 저장하면 그 회차 출결 명단을 가져와요."}
            </p>
          </div>
          <div className="space-y-2">
            <Label htmlFor="retro-participants">붙여넣기 (한 줄에 &quot;이름 기수&quot;)</Label>
            <Textarea
              id="retro-participants"
              rows={10}
              value={text}
              placeholder={"김그로 6\n이로그 5기\n박성장, 6"}
              onChange={(e) => setText(e.target.value)}
            />
            <p className="text-xs text-muted-foreground">쉼표·탭·공백 모두 괜찮아요. 기수는 빼도 돼요.</p>
          </div>
          <Button onClick={() => void save()} disabled={saving || !dirty}>명단 저장</Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>
            제출 {submitted} / {participants.length}명
          </CardTitle>
          <CardDescription>숨긴 회고는 미제출로 쳐요. 이름은 공백·대소문자·붙인 기수를 무시하고 맞춰요.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          {participants.length === 0 ? (
            <p className="text-sm text-muted-foreground">왼쪽에서 참여 명단을 저장하면 여기에 제출 여부가 나와요.</p>
          ) : (
            <>
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold">아직 안 낸 사람 ({missing.length})</h3>
                  {missing.length > 0 && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => void copyToClipboard(missing.map((row) => row.participant.name).join(", "), "미제출자 이름을 복사했어요.")}
                    >
                      <Copy /> 이름 복사
                    </Button>
                  )}
                </div>
                {missing.length === 0 ? (
                  <p className="text-sm text-muted-foreground">모두 냈어요! 🎄</p>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {missing.map((row) => (
                      <Badge key={`${row.participant.name}-${row.participant.generation}`} variant="outline">{label(row.participant)}</Badge>
                    ))}
                  </div>
                )}
              </div>
              <div className="space-y-2">
                <h3 className="text-sm font-semibold">낸 사람 ({submitted})</h3>
                <div className="flex flex-wrap gap-1.5">
                  {check.rows.filter((row) => row.retroId).map((row) => (
                    <Badge key={`${row.participant.name}-${row.participant.generation}`} variant="secondary">
                      <Check /> {label(row.participant)}
                    </Badge>
                  ))}
                </div>
              </div>
            </>
          )}
          {check.unmatched.length > 0 && (
            <div className="space-y-2 rounded-md bg-muted px-3 py-3">
              <h3 className="text-sm font-semibold">명단에서 못 찾은 제출 ({check.unmatched.length})</h3>
              <p className="text-xs text-muted-foreground">이름 오타거나 명단에 빠진 사람일 수 있어요. 명단에 추가하면 맞춰져요.</p>
              <div className="flex flex-wrap gap-1.5">
                {check.unmatched.map((u) => <Badge key={u.id} variant="outline">{u.name || "(이름 없음)"}</Badge>)}
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
