import { NextRequest, NextResponse } from "next/server";
import { parsePreRegistrationInput } from "@/domain/preRegistration/rules";
import { preRegistrationServerRepository } from "@/infrastructure/repositories/server/preRegistrationServerRepository";

/**
 * 사전등록 제출
 *
 * POST { generation, name, formData }
 * - 200 { success: true, id }
 * - 400 { error } 본문 형식·크기 검증 실패
 * - 500 { error } 저장 실패
 *
 * @param {NextRequest} request - 요청
 * @returns {Promise<NextResponse>} 응답
 */
export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "요청 형식이 올바르지 않습니다." }, { status: 400 });
  }

  const parsed = parsePreRegistrationInput(body);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }

  try {
    const id = await preRegistrationServerRepository.submitPreRegistration(parsed.value);
    return NextResponse.json({ success: true, id });
  } catch (error) {
    console.error("Pre-registration API error:", error);
    return NextResponse.json(
      { error: "사전등록 처리 중 오류가 발생했습니다." },
      { status: 500 }
    );
  }
}
