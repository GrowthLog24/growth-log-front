import type { Metadata } from "next";
import { ChallengeDashboard } from "../_shared/ChallengeDashboard";
import { urbanfit } from "./data";

export const metadata: Metadata = {
  title: "어반핏 6기 · 주 3회 운동 챌린지 10주 최종 결산",
  description:
    "어반핏 주 3회 운동 챌린지 6기 10주간의 최종 결산 리포트. 멤버별 인증 기록과 주차별 집계를 확인하세요.",
};

export default function UrbanfitClubPage() {
  return <ChallengeDashboard {...urbanfit} />;
}
