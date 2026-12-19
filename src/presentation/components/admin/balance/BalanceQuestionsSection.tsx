"use client";

import { useState } from "react";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { saveBalanceQuestionsAction, type BalanceAdminData } from "@/app/admin/_actions/balance";
import {
  BALANCE_CHOICE_MAX_LENGTH,
  BALANCE_QUESTION_MAX_COUNT,
  BALANCE_TITLE_MAX_LENGTH,
  type BalanceQuestion,
} from "@/domain/balance/questions";
import { hasSameQuestionOrder } from "@/domain/balance/rules";

interface BalanceQuestionsSectionProps {
  data: BalanceAdminData;
  onChanged: () => Promise<void>;
}

function newQuestionId(): string {
  return `q-${crypto.randomUUID().slice(0, 8)}`;
}

/**
 * 질문 편집 탭.
 * 문구만 고치면 바로 저장하고, 순서·개수가 바뀌면 새 판(전체 초기화)과 함께 저장할지 한 번 더 묻습니다.
 */
export function BalanceQuestionsSection({ data, onChanged }: BalanceQuestionsSectionProps) {
  const [draft, setDraft] = useState<BalanceQuestion[]>(() => data.questions.map((q) => ({ ...q })));
  const [saving, setSaving] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  const orderChanged = !hasSameQuestionOrder(data.questions, draft);
  const dirty = JSON.stringify(draft) !== JSON.stringify(data.questions);

  const update = (i: number, field: "title" | "a" | "b", value: string) =>
    setDraft((prev) => prev.map((q, j) => (j === i ? { ...q, [field]: value } : q)));

  const move = (i: number, delta: -1 | 1) =>
    setDraft((prev) => {
      const j = i + delta;
      if (j < 0 || j >= prev.length) return prev;
      const next = [...prev];
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });

  const remove = (i: number) => setDraft((prev) => prev.filter((_, j) => j !== i));

  const add = () => setDraft((prev) => [...prev, { id: newQuestionId(), title: "", a: "", b: "" }]);

  const save = async (resetRound: boolean) => {
    setSaving(true);
    try {
      const res = await saveBalanceQuestionsAction(draft, resetRound);
      if ("error" in res) {
        toast.error(res.error);
        return;
      }
      if (res.result === "needsReset") {
        setConfirmReset(true);
        return;
      }
      toast.success(resetRound ? "질문을 저장하고 새 판을 시작했어요." : "질문 문구를 저장했어요.");
      setConfirmReset(false);
      await onChanged();
    } catch (error) {
      console.error("[balance-admin] save questions", error);
      toast.error("저장하지 못했습니다.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>질문 편집</CardTitle>
        <CardDescription>
          문구만 고치면 진행 중에도 바로 반영돼요. 순서를 바꾸거나 추가·삭제하면 표가 다른 질문에 붙지 않도록 새 판(1번 질문, 0표)으로 시작해요.
          {!data.questionsSaved && " 지금은 기본 질문 12개를 쓰는 중이에요."}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {draft.map((q, i) => (
          <div key={q.id} className="flex gap-2 rounded-lg border p-3">
            <div className="flex w-8 shrink-0 flex-col items-center gap-1 pt-1">
              <span className="font-mono text-sm font-semibold">{i + 1}</span>
              <Button variant="ghost" size="icon-sm" aria-label="위로" disabled={i === 0} onClick={() => move(i, -1)}>
                <ArrowUp />
              </Button>
              <Button variant="ghost" size="icon-sm" aria-label="아래로" disabled={i === draft.length - 1} onClick={() => move(i, 1)}>
                <ArrowDown />
              </Button>
            </div>
            <div className="min-w-0 flex-1 space-y-2">
              <Input
                value={q.title}
                maxLength={BALANCE_TITLE_MAX_LENGTH}
                placeholder="질문 (예: 금요일 오후 6시, 배포 버튼 앞)"
                aria-label={`${i + 1}번 질문`}
                onChange={(e) => update(i, "title", e.target.value)}
              />
              <div className="grid gap-2 sm:grid-cols-2">
                <Input
                  value={q.a}
                  maxLength={BALANCE_CHOICE_MAX_LENGTH}
                  placeholder="A 선택지"
                  aria-label={`${i + 1}번 A`}
                  onChange={(e) => update(i, "a", e.target.value)}
                />
                <Input
                  value={q.b}
                  maxLength={BALANCE_CHOICE_MAX_LENGTH}
                  placeholder="B 선택지"
                  aria-label={`${i + 1}번 B`}
                  onChange={(e) => update(i, "b", e.target.value)}
                />
              </div>
            </div>
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={`${i + 1}번 질문 삭제`}
              className="text-destructive hover:text-destructive"
              disabled={draft.length <= 1}
              onClick={() => remove(i)}
            >
              <Trash2 />
            </Button>
          </div>
        ))}

        <div className="flex flex-wrap items-center gap-2 pt-2">
          <Button variant="outline" disabled={draft.length >= BALANCE_QUESTION_MAX_COUNT} onClick={add}>
            <Plus /> 질문 추가
          </Button>
          <Button variant="ghost" disabled={!dirty || saving} onClick={() => setDraft(data.questions.map((q) => ({ ...q })))}>
            되돌리기
          </Button>
          <div className="ml-auto flex items-center gap-3">
            {orderChanged && <span className="text-sm text-destructive">순서·개수가 바뀌어서 저장하면 새 판이 시작돼요</span>}
            <Button disabled={!dirty || saving} onClick={() => void save(false)}>
              저장
            </Button>
          </div>
        </div>
      </CardContent>

      <Dialog open={confirmReset} onOpenChange={setConfirmReset}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>새 판으로 시작하면서 저장할까요?</DialogTitle>
            <DialogDescription>
              질문 순서나 개수가 바뀌었어요. 저장하면 1번 질문부터 0표로 다시 시작하고, 지금 판의 표는 결과 표에서 빠져요.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmReset(false)}>취소</Button>
            <Button variant="destructive" disabled={saving} onClick={() => void save(true)}>
              새 판으로 저장
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
