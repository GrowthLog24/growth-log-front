import { NextRequest, NextResponse } from "next/server";
import { parseRetroInput } from "@/domain/retro/rules";
import { checkRetroSubmitGate, type RetroSettings } from "@/domain/retro/admin";
import { retroServerRepository } from "@/infrastructure/repositories/server/retroServerRepository";
import { isRetroDemo } from "@/app/reflection/demo";

/**
 * 송년회 회고 제출
 *
 * POST { code, name, html, keywords, ornament }
 * - 200 { success: true, id, replaced } replaced: 같은 이름의 이전 회고를 바꿨으면 true
 * - 400 { error } 본문 형식·길이 검증 실패
 * - 403 { error } 제출 코드가 틀렸거나, 제출을 닫았거나, 마감 시각이 지남
 *
 * 제출 스위치·코드는 어드민(/admin/reflection)에서 정합니다. 어드민에서 아직 저장하지 않았으면
 * 환경변수 RETRO_SUBMIT_CODE로 확인하고, 그것도 없으면 받지 않습니다.
 * - 500 { error } 저장 실패
 *
 * 이름은 저장하지만 트리 화면에는 내려보내지 않습니다.
 *
 * @param {NextRequest} request - 요청
 * @returns {Promise<NextResponse>} 응답
 */
export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "요청 형식이 올바르지 않아요." }, { status: 400 });
  }

  let settings: RetroSettings | null = null;
  if (!isRetroDemo()) {
    try {
      settings = await retroServerRepository.getSettings();
    } catch (error) {
      console.error("Retro settings load error:", error);
      return NextResponse.json({ error: "잠시 뒤 다시 시도해 주세요." }, { status: 500 });
    }
  }

  const code = typeof body === "object" && body !== null ? (body as { code?: unknown }).code : undefined;
  const gate = checkRetroSubmitGate(settings, process.env.RETRO_SUBMIT_CODE, code, Date.now());
  if (!gate.ok) {
    const error = {
      closed: "지금은 회고를 받지 않고 있어요. 운영진에게 문의해 주세요.",
      deadline: "회고 제출이 마감됐어요. 운영진에게 문의해 주세요.",
      code: "제출 코드가 맞지 않아요. 운영진이 알려 준 코드를 확인해 주세요.",
    }[gate.reason];
    return NextResponse.json({ error }, { status: 403 });
  }

  const parsed = parseRetroInput(body);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }

  if (isRetroDemo()) {
    return NextResponse.json({ success: true, id: "demo1", replaced: false });
  }

  try {
    const { id, replaced } = await retroServerRepository.submit(parsed.value);
    return NextResponse.json({ success: true, id, replaced });
  } catch (error) {
    console.error("Retro submit API error:", error);
    return NextResponse.json({ error: "회고를 저장하지 못했어요. 잠시 뒤 다시 시도해 주세요." }, { status: 500 });
  }
}
