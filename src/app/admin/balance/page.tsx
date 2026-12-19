import { BalanceConsole } from "@/presentation/components/admin/balance/BalanceConsole";

/**
 * 송년회 밸런스게임 운영 페이지 (/admin/balance)
 *
 * 진행 · 투표 받기 · 진행자 코드 · 질문 편집. 모든 읽기·쓰기는 운영 그룹 Server Action으로 합니다.
 */
export default function AdminBalancePage() {
  return <BalanceConsole />;
}
