import { RetroConsole } from "@/presentation/components/admin/retro/RetroConsole";

/**
 * 송년회 회고 트리 운영 페이지 (/admin/reflection)
 *
 * 제출 설정 · 제출 목록 · 미제출자 확인. 모든 읽기·쓰기는 운영 그룹 Server Action으로 합니다.
 */
export default function AdminRetroPage() {
  return <RetroConsole />;
}
