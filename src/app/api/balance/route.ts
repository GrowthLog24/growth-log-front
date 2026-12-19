import { NextRequest, NextResponse } from "next/server";
import { parseVoteInput } from "@/domain/balance/rules";
import { balanceServerRepository } from "@/infrastructure/repositories/server/balanceServerRepository";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };

/**
 * 밸런스게임 현재 상태 (폰·대형 화면이 1~2초마다 폴링)
 *
 * GET → 200 { index, round, count, accepting, question: { title, a, b }, counts: { A, B }, stage, endsAt, stageSecs, serverNow }
 */
export async function GET() {
  try {
    const snapshot = await balanceServerRepository.getPublicState();
    return NextResponse.json({ ...snapshot, serverNow: Date.now() }, { headers: NO_STORE });
  } catch (error) {
    console.error("Balance state API error:", error);
    return NextResponse.json({ error: "상태를 불러오지 못했어요." }, { status: 500, headers: NO_STORE });
  }
}

/**
 * 투표
 *
 * POST { voterId, index, choice: "A" | "B" }
 * - 200 { success: true }
 * - 400 { error } 형식 오류
 * - 403 { error } 투표를 받지 않는 중 (어드민에서 끔)
 * - 409 { error } 이미 다음 질문으로 넘어감 · 토론이 끝남
 * - 500 { error } 저장 실패
 */
export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "요청 형식이 올바르지 않아요." }, { status: 400 });
  }
  const parsed = parseVoteInput(body);
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });

  try {
    const result = await balanceServerRepository.vote(parsed.value);
    if (result === "closed") return NextResponse.json({ error: "지금은 투표를 받지 않아요." }, { status: 403 });
    if (result === "timeUp") return NextResponse.json({ error: "토론이 끝나서 투표가 마감됐어요." }, { status: 409 });
    if (result === "moved") return NextResponse.json({ error: "벌써 다음 질문으로 넘어갔어요." }, { status: 409 });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Balance vote API error:", error);
    return NextResponse.json({ error: "투표를 저장하지 못했어요. 다시 눌러 주세요." }, { status: 500 });
  }
}
