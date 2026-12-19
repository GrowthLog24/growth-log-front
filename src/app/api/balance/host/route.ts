import { NextRequest, NextResponse } from "next/server";
import { isHostAction, isValidHostCode, resolveHostCode } from "@/domain/balance/rules";
import { balanceServerRepository } from "@/infrastructure/repositories/server/balanceServerRepository";

/**
 * 진행자 조작 (다음·이전 질문, 전체 초기화)
 *
 * POST { code, action: "next" | "prev" | "reset" }
 * - 200 { index, round, counts }
 * - 400 { error } 동작 이름 오류
 * - 403 { error } 진행자 코드 불일치, 또는 어드민·환경변수(BALANCE_HOST_CODE) 어디에도 코드가 없음
 * - 500 { error } 저장 실패
 */
export async function POST(request: NextRequest) {
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "요청 형식이 올바르지 않아요." }, { status: 400 });
  }
  const action = body?.action;
  if (!isHostAction(action)) return NextResponse.json({ error: "없는 동작이에요." }, { status: 400 });

  try {
    const expected = resolveHostCode(await balanceServerRepository.getHostCode(), process.env.BALANCE_HOST_CODE);
    if (!isValidHostCode(body?.code, expected)) {
      return NextResponse.json({ error: "진행자 코드가 맞지 않아요." }, { status: 403 });
    }
    return NextResponse.json(await balanceServerRepository.control(action));
  } catch (error) {
    console.error("Balance host API error:", error);
    return NextResponse.json({ error: "바꾸지 못했어요. 다시 눌러 주세요." }, { status: 500 });
  }
}
