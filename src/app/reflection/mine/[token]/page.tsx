import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { RetroClosed } from "@/presentation/components/retro/RetroClosed";
import { RetroView } from "@/presentation/components/retro/RetroView";
import { canViewRetros, loadRetroPublicStatus } from "../../status";
import { findOwnedRetro } from "../load";

export const metadata: Metadata = {
  title: "내 2026 회고",
  robots: { index: false, follow: false },
  // 주소에 개인 토큰이 있어서 다른 사이트로 넘어갈 때 주소를 보내지 않음
  referrer: "no-referrer",
};

export const dynamic = "force-dynamic";

interface MyRetroPageProps {
  params: Promise<{ token: string }>;
}

/**
 * 내 회고 보기·내려받기 (/reflection/mine/[token])
 *
 * 운영진이 어드민에서 만든 개인 링크로만 들어옵니다. 다시 보기 기한이 지나면 닫힙니다.
 */
export default async function MyRetroPage({ params }: MyRetroPageProps) {
  const { token } = await params;
  const status = await loadRetroPublicStatus();
  if (!(await canViewRetros(status))) return <RetroClosed viewUntil={status.viewUntil} />;
  const retro = await findOwnedRetro(token);
  if (!retro) notFound();
  return (
    <RetroView
      id={retro.id}
      meta={`2026 그로스로그 회고 · ${retro.name || "내"} 회고`}
      keywords={retro.keywords}
      downloadHref={`/reflection/mine/${token}/download`}
    />
  );
}
