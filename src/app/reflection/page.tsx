import type { Metadata } from "next";
import { numberRetros } from "@/domain/retro/rules";
import { retroServerRepository } from "@/infrastructure/repositories/server/retroServerRepository";
import { RetroClosed } from "@/presentation/components/retro/RetroClosed";
import { RetroTree, type TreeRetro } from "@/presentation/components/retro/RetroTree";
import { demoRetros, isRetroDemo } from "./demo";
import { canViewRetros, loadRetroPublicStatus } from "./status";

export const metadata: Metadata = {
  title: "2026 회고 트리",
  description: "그로스로그 6기 송년회 회고 트리",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

/**
 * 송년회 회고 트리 (/reflection)
 */
export default async function RetroTreePage() {
  const status = await loadRetroPublicStatus();
  if (!(await canViewRetros(status))) return <RetroClosed viewUntil={status.viewUntil} />;
  if (isRetroDemo()) return <RetroTree retros={demoRetros()} status={status} />;
  let retros: TreeRetro[] = [];
  let loadError: string | undefined;
  try {
    const stored = await retroServerRepository.getAll();
    retros = numberRetros(stored).map(({ id, no, slot, ornament, keywords }) => ({ id, no, slot, ornament, keywords }));
  } catch (error) {
    console.error("Failed to load retros:", error);
    loadError = "회고를 불러오지 못했어요. 새로고침해 주세요.";
  }
  return <RetroTree retros={retros} loadError={loadError} status={status} />;
}
