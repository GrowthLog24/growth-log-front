import type { Metadata, Viewport } from "next";
import { BalanceVote } from "@/presentation/components/balance/BalanceVote";

export const metadata: Metadata = {
  title: "밸런스게임 투표",
  description: "그로스로그 6기 송년회 밸런스게임",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { themeColor: "#0B1C13" };

/**
 * 송년회 밸런스게임 — 참가자 투표 (/balance)
 */
export default function BalanceVotePage() {
  return <BalanceVote />;
}
