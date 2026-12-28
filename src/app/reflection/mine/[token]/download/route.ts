import { NextResponse } from "next/server";
import { retroDownloadHeaders } from "@/domain/retro/rules";
import { retroServerRepository } from "@/infrastructure/repositories/server/retroServerRepository";
import { demoHtml, isRetroDemo } from "../../../demo";
import { canViewRetros, loadRetroPublicStatus } from "../../../status";
import { findOwnedRetro } from "../../load";

export const dynamic = "force-dynamic";

/**
 * 내 회고 HTML 파일 내려받기 (/reflection/mine/[token]/download)
 *
 * 개인 링크 토큰이 맞을 때만 HTML 원문을 첨부 파일로 돌려줍니다.
 * 다시 보기 기한이 지났거나 토큰이 틀리면 404입니다.
 *
 * @param {Request} _request - 요청
 * @param {{ params: Promise<{ token: string }> }} context - 경로 파라미터
 * @returns {Promise<NextResponse>} HTML 파일 또는 404
 */
export async function GET(_request: Request, context: { params: Promise<{ token: string }> }) {
  const { token } = await context.params;
  if (!(await canViewRetros(await loadRetroPublicStatus()))) {
    return new NextResponse("Not found", { status: 404 });
  }
  const retro = await findOwnedRetro(token);
  if (!retro) return new NextResponse("Not found", { status: 404 });

  const html = isRetroDemo() ? await demoHtml() : await retroServerRepository.getHtml(retro.id);
  if (html == null) return new NextResponse("Not found", { status: 404 });
  return new NextResponse(html, { status: 200, headers: retroDownloadHeaders(retro.name) });
}
