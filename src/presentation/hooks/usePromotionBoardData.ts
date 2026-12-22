"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { getKnouBoardViewAction } from "@/app/admin/_actions/promotion";
import type { PromotionBoardSnapshot } from "@/domain/entities";
import type { KnouBoardView, KnouCampaign } from "@/domain/knouPromotion/records";

const EMPTY_SNAPSHOT: PromotionBoardSnapshot = {
  source: "firestore",
  sourceLabel: "Firestore",
  syncedAt: "",
  postRounds: [],
  boards: [],
};

const EMPTY_VIEW: KnouBoardView = { campaigns: [], campaignId: null, snapshot: EMPTY_SNAPSHOT };

/**
 * 방송대 홍보 게시판 스냅샷(Firestore)을 홍보 묶음 단위로 불러옵니다.
 * 처음 화면을 열 때와 창에 다시 돌아올 때 새로 읽고, 저장 후에는 `refresh`를 호출합니다.
 * 읽기에 실패하면 마지막으로 성공한 스냅샷을 유지합니다.
 *
 * @returns 홍보 묶음 목록, 선택된 묶음, 그 묶음의 게시판 스냅샷과 갱신 함수
 */
export function usePromotionBoardData() {
  const [view, setView] = useState<KnouBoardView>(EMPTY_VIEW);
  const [isRefreshing, setIsRefreshing] = useState(true);
  const [error, setError] = useState("");
  // 늦게 도착한 이전 응답이 최신 응답을 덮어쓰지 않도록 요청 순번을 둡니다.
  const requestIdRef = useRef(0);
  // 사용자가 고른 홍보 묶음. null이면 서버가 최신 기수 묶음을 고릅니다.
  const wantedCampaignRef = useRef<string | null>(null);

  const load = useCallback(async () => {
    const requestId = requestIdRef.current + 1;
    requestIdRef.current = requestId;
    setIsRefreshing(true);

    try {
      const next = await getKnouBoardViewAction(wantedCampaignRef.current);
      if (requestId !== requestIdRef.current) return;
      wantedCampaignRef.current = next.campaignId;
      setView(next);
      setError("");
    } catch (reason) {
      if (requestId !== requestIdRef.current) return;
      setError(reason instanceof Error ? reason.message : "게시판 데이터를 읽지 못했습니다.");
    } finally {
      if (requestId === requestIdRef.current) setIsRefreshing(false);
    }
  }, []);

  /** 다른 홍보 묶음을 골라 그 묶음의 차수 기록을 불러옵니다. */
  const selectCampaign = useCallback(
    (campaignId: string) => {
      wantedCampaignRef.current = campaignId;
      void load();
    },
    [load],
  );

  useEffect(() => {
    void load();
    const handleFocus = () => void load();
    window.addEventListener("focus", handleFocus);
    return () => window.removeEventListener("focus", handleFocus);
  }, [load]);

  const campaign: KnouCampaign | null = view.campaigns.find((item) => item.id === view.campaignId) ?? null;

  return {
    snapshot: view.snapshot,
    campaigns: view.campaigns,
    campaign,
    isRefreshing,
    error,
    refresh: load,
    selectCampaign,
  };
}
