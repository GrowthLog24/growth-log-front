import { NextResponse } from "next/server";
import { retroHtmlHeaders } from "@/domain/retro/rules";
import { retroServerRepository } from "@/infrastructure/repositories/server/retroServerRepository";
import { demoHtml, isRetroDemo } from "../../demo";
import { canViewRetros, loadRetroPublicStatus } from "../../status";

export const dynamic = "force-dynamic";

/**
 * 회고 HTML 원문 (/reflection/[id]/raw)
 *
 * 멤버가 올린 HTML을 그대로 돌려주되, CSP sandbox 헤더로 고유 출처에 가둬서
 * 이 사이트의 쿠키·로그인·다른 페이지에 접근하지 못하게 합니다.
 * 트리 모달과 /reflection/[id]의 sandbox iframe이 이 주소를 엽니다.
 * 다시 보기 기한이 지나면 운영진 말고는 404를 돌려줍니다.
 *
 * @param {Request} _request - 요청
 * @param {{ params: Promise<{ id: string }> }} context - 경로 파라미터
 * @returns {Promise<NextResponse>} HTML 응답 또는 404
 */
export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  if (!/^[A-Za-z0-9]{1,40}$/.test(id)) {
    return new NextResponse("Not found", { status: 404 });
  }
  if (!(await canViewRetros(await loadRetroPublicStatus()))) {
    return new NextResponse("Not found", { status: 404 });
  }
  const html = isRetroDemo() ? await demoHtml() : await retroServerRepository.getHtml(id);
  if (html == null) {
    return new NextResponse("Not found", { status: 404 });
  }
  return new NextResponse(html, { status: 200, headers: retroHtmlHeaders() });
}
