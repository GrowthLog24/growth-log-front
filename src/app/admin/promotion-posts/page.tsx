"use client";

import { useCallback, useState } from "react";
import { toast } from "sonner";
import { CampaignDraftForm } from "@/presentation/components/admin/promotion/CampaignDraftForm";
import { CampaignCreateDialog } from "@/presentation/components/admin/promotion/CampaignCreateDialog";
import { KnouExtensionGuide } from "@/presentation/components/admin/promotion/KnouExtensionGuide";
import { LoginFlow } from "@/presentation/components/admin/promotion/LoginFlow";
import { PromotionBoardTable } from "@/presentation/components/admin/promotion/PromotionBoardTable";
import { PromotionMetricGrid } from "@/presentation/components/admin/promotion/PromotionMetricGrid";
import { BoardEditDialog } from "@/presentation/components/admin/promotion/BoardEditDialog";
import { downloadKnouBoardExport } from "@/shared/utils/knouBoardExcel";
import { usePromotionBoardData } from "@/presentation/hooks/usePromotionBoardData";
import { useKnouExtension } from "@/presentation/hooks/useKnouExtension";
import type { PromotionBoard } from "@/domain/entities";

/**
 * 방송대 홍보 게시 관리 페이지.
 * 홍보 묶음(몇 기 · 무슨 홍보)별 게시 현황(Firestore)과 편집, 게시글 작성,
 * 방송대 게시 도우미(Chrome 확장)를 통한 게시 자동화를 한 화면에서 처리합니다.
 */
export default function AdminPromotionPostsPage() {
  const [selectedBoards, setSelectedBoards] = useState<PromotionBoard[]>([]);
  const { snapshot, campaigns, campaign, isRefreshing, error, refresh, selectCampaign } = usePromotionBoardData();
  const showNotice = useCallback((message: string) => toast.info(message), []);
  // undefined: 닫힘, null: 새 게시판 추가, 그 외: 해당 게시판 편집
  const [editingBoard, setEditingBoard] = useState<PromotionBoard | null | undefined>(undefined);
  const [creatingCampaign, setCreatingCampaign] = useState(false);
  const refreshBoards = useCallback(() => void refresh(), [refresh]);
  // 게시와 1페이지 확인이 같은 확장 작업 하나를 함께 쓰도록 페이지에서 한 번만 연결합니다.
  const extension = useKnouExtension(refreshBoards);
  const extensionBusy = extension.job !== null && extension.job.status !== "done";
  const checkDisabledReason =
    extension.status !== "ready"
      ? "방송대 게시 도우미(Chrome 확장)를 먼저 연결하세요."
      : extensionBusy
        ? "진행 중인 작업이 끝나면 확인할 수 있습니다."
        : "";
  const checkFirstPage = useCallback(
    async (boards: PromotionBoard[]) => {
      try {
        await extension.start({
          kind: "check",
          boards: boards.map((board) => ({ boardId: board.id, name: board.name, boardUrl: board.boardUrl, regionName: board.type === "지역대학" ? board.name : "" })),
        });
        toast.info(`${boards.length}곳의 1페이지와 조회수를 확인합니다. 결과는 게시글 작성 카드 아래 진행 목록에 나옵니다.`);
      } catch (reason) {
        toast.error(reason instanceof Error ? reason.message : "1페이지 확인을 시작하지 못했습니다.");
      }
    },
    [extension],
  );
  const exportBoards = useCallback(() => {
    const today = new Date().toISOString().slice(0, 10);
    const label = campaign ? `-${campaign.label.replace(/\s+/g, "-")}` : "";
    downloadKnouBoardExport(snapshot, `방송대-홍보-게시판${label}-${today}.xlsx`);
  }, [campaign, snapshot]);

  return (
    <div className="space-y-4">
      <p className="text-muted-foreground">
        방송대 학과·지역대학 게시판 홍보 현황을 확인하고 게시글 게시 자동화를 요청합니다.
      </p>

      <PromotionMetricGrid boards={snapshot.boards} />

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.7fr)_minmax(280px,0.72fr)]">
        <CampaignDraftForm
          key={campaign?.id ?? "none"}
          selectedBoards={selectedBoards}
          campaign={campaign}
          postRounds={snapshot.postRounds}
          onNotice={showNotice}
          extension={extension}
        />
        <div className="space-y-4">
          <KnouExtensionGuide />
          <LoginFlow />
        </div>
      </div>

      <PromotionBoardTable
        snapshot={snapshot}
        isRefreshing={isRefreshing}
        error={error}
        onRefresh={refreshBoards}
        onSelectionChange={setSelectedBoards}
        onEditBoard={setEditingBoard}
        onExport={exportBoards}
        campaigns={campaigns}
        campaignId={campaign?.id ?? null}
        onSelectCampaign={selectCampaign}
        onCreateCampaign={() => setCreatingCampaign(true)}
        onCheckFirstPage={(boards) => void checkFirstPage(boards)}
        checkDisabledReason={checkDisabledReason}
      />

      {editingBoard !== undefined ? (
        <BoardEditDialog
          key={editingBoard?.id ?? "new"}
          board={editingBoard}
          campaign={campaign}
          open
          onOpenChange={(open) => !open && setEditingBoard(undefined)}
          onChanged={refreshBoards}
        />
      ) : null}

      {creatingCampaign ? (
        <CampaignCreateDialog
          open
          defaultCohort={campaigns[0]?.cohort ?? 1}
          onOpenChange={setCreatingCampaign}
          onCreated={selectCampaign}
        />
      ) : null}
    </div>
  );
}
