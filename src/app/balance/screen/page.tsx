import type { Metadata } from "next";
import { BalanceScreen } from "@/presentation/components/balance/BalanceScreen";

export const metadata: Metadata = {
  title: "밸런스게임",
  description: "그로스로그 6기 송년회 밸런스게임 발표 화면",
  robots: { index: false, follow: false },
};

/**
 * 송년회 밸런스게임 — 발표 화면 (/balance/screen)
 */
export default function BalanceScreenPage() {
  return <BalanceScreen />;
}
