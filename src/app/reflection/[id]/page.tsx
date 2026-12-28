import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { numberRetros } from "@/domain/retro/rules";
import { retroServerRepository } from "@/infrastructure/repositories/server/retroServerRepository";
import { RetroClosed } from "@/presentation/components/retro/RetroClosed";
import { RetroView } from "@/presentation/components/retro/RetroView";
import { demoRetros, isRetroDemo } from "../demo";
import { canViewRetros, loadRetroPublicStatus } from "../status";

export const metadata: Metadata = {
  title: "2026 회고",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

interface RetroPageProps {
  params: Promise<{ id: string }>;
}

/**
 * 회고 하나 보기 (/reflection/[id]). 번호는 트리와 같게 전체 회고 기준으로 다시 매깁니다.
 */
export default async function RetroPage({ params }: RetroPageProps) {
  const { id } = await params;
  const status = await loadRetroPublicStatus();
  if (!(await canViewRetros(status))) return <RetroClosed viewUntil={status.viewUntil} />;
  const numbered = isRetroDemo() ? demoRetros() : numberRetros(await retroServerRepository.getAll());
  const retro = numbered.find((r) => r.id === id);
  if (!retro) notFound();
  return <RetroView id={retro.id} meta={`2026 그로스로그 회고 · No.${String(retro.no).padStart(2, "0")}`} keywords={retro.keywords} />;
}
