"use client";

import { Loader2, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { tallyVotes } from "@/domain/hackathon/rules";
import type { HackathonTeam, HackathonVote } from "@/domain/hackathon/types";
import { formatKstTime } from "@/shared/lib/hackathonExport";

interface VotesSectionProps {
  teams: readonly HackathonTeam[];
  /** null = 집계 꺼짐 */
  votes: readonly HackathonVote[] | null;
  enabled: boolean;
  loading: boolean;
  failed: boolean;
  onEnabledChange: (next: boolean) => void;
  onReload: () => Promise<void>;
}

interface VotesResultProps {
  teams: readonly HackathonTeam[];
  votes: readonly HackathonVote[];
}

/**
 * 휴먼 투표 집계 (admin 전용): 집계 온오프 스위치, 팀별 득표 순위, 투표자 목록
 * 집계를 켰을 때만 서버에서 투표 기록을 불러옵니다.
 */
export function VotesSection({
  teams,
  votes,
  enabled,
  loading,
  failed,
  onEnabledChange,
  onReload,
}: VotesSectionProps) {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-4 rounded-lg border p-3">
        <div className="space-y-0.5">
          <Label htmlFor="hk-votes-tally" className="text-sm font-semibold">
            투표 집계 보기
          </Label>
          <p className="text-xs text-muted-foreground">
            켜면 투표 기록을 한 번 불러옵니다. 최신 값은 새로고침 버튼으로 다시 불러오세요.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {enabled && (
            <Button variant="outline" size="sm" onClick={() => void onReload()} disabled={loading}>
              {loading ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <RefreshCw className="mr-1 h-4 w-4" />}
              새로고침
            </Button>
          )}
          <Switch id="hk-votes-tally" checked={enabled} onCheckedChange={onEnabledChange} />
        </div>
      </div>
      {enabled && votes === null && failed && !loading && (
        <p className="py-8 text-sm text-destructive">투표 기록을 불러오지 못했습니다. 새로고침을 눌러 주세요.</p>
      )}
      {enabled && votes === null && !failed && (
        <div className="flex items-center gap-2 py-8 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" /> 투표 기록을 불러오는 중…
        </div>
      )}
      {enabled && votes !== null && <VotesResult teams={teams} votes={votes} />}
    </div>
  );
}

function VotesResult({ teams, votes }: VotesResultProps) {
  const tally = tallyVotes(teams, votes);
  const maxCount = Math.max(1, ...tally.map((row) => row.count));
  const knownIds = new Set(teams.map((team) => team.id));
  const unknownVotes = votes.filter((vote) => !knownIds.has(vote.teamId)).length;

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">득표 순위 (총 {votes.length}표)</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {tally.map(({ team, count }, index) => (
            <div key={team.id} className="space-y-1">
              <div className="flex items-center justify-between text-sm">
                <span className="font-semibold">
                  {count > 0 ? `${index + 1}. ` : ""}{team.name}
                </span>
                <span className="font-mono tabular-nums">{count}표</span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full origin-left rounded-full bg-primary transition-transform"
                  style={{ transform: `scaleX(${count / maxCount})` }}
                />
              </div>
            </div>
          ))}
          {tally.length === 0 && <p className="text-sm text-muted-foreground">팀이 없습니다.</p>}
          {unknownVotes > 0 && (
            <p className="text-sm text-destructive">설정에 없는 팀에 대한 투표 {unknownVotes}건 (집계 제외)</p>
          )}
        </CardContent>
      </Card>
      <VoterListCard teams={teams} votes={votes} />
    </div>
  );
}

function VoterListCard({ teams, votes }: VotesResultProps) {
  const sorted = [...votes].sort((a, b) => a.createdAt - b.createdAt);
  const teamName = (teamId: string) => teams.find((team) => team.id === teamId)?.name ?? teamId;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">투표자 목록</CardTitle>
      </CardHeader>
      <CardContent className="max-h-[32rem] overflow-y-auto">
        {sorted.length === 0 ? (
          <p className="text-sm text-muted-foreground">아직 투표가 없습니다.</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>시각</TableHead>
                <TableHead>투표자</TableHead>
                <TableHead>선택 팀</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {sorted.map((vote) => (
                <TableRow key={vote.id}>
                  <TableCell className="font-mono text-xs tabular-nums">{formatKstTime(vote.createdAt)}</TableCell>
                  <TableCell>{vote.memberName}</TableCell>
                  <TableCell>{teamName(vote.teamId)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}
