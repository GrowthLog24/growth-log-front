import { NextResponse } from "next/server";
import { decideCheckin, parseCheckinRequest } from "@/domain/checkin/submit";
import { attendanceServerRepository } from "@/infrastructure/repositories/server/attendanceServerRepository";
import { checkinConfigServerRepository } from "@/infrastructure/repositories/server/checkinConfigServerRepository";
import { meetingServerRepository } from "@/infrastructure/repositories/server/meetingServerRepository";
import { memberServerRepository } from "@/infrastructure/repositories/server/memberServerRepository";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };

function json(body: Record<string, unknown>, status = 200) {
  return NextResponse.json(body, { status, headers: NO_STORE });
}

/**
 * 회원 라운지 QR 출석 체크
 *
 * POST { meetingId, memberId, latitude, longitude }
 * - 200 { ok: true, alreadyAttended: boolean }
 * - 400 요청 형식 오류 / 403 허용 장소 밖 / 404 회원·회차 없음 / 409 체크인 마감 / 500 서버 오류
 *
 * 체크인 개방 여부·대상 회차·허용 장소는 서버의 설정 문서로 판정하고,
 * 회차의 기수·회차 번호도 서버에서 읽어 기록합니다. 이미 출석·지각으로 기록된
 * 회원은 상태를 덮어쓰지 않습니다.
 *
 * @param {Request} request - 요청
 * @returns {Promise<NextResponse>} 응답
 */
export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return json({ error: "잘못된 요청입니다." }, 400);
  }

  const checkin = parseCheckinRequest(body);
  if (!checkin) return json({ error: "잘못된 요청입니다." }, 400);

  try {
    const [config, member, meeting, existingStatus] = await Promise.all([
      checkinConfigServerRepository.getCurrent(),
      memberServerRepository.findById(checkin.memberId),
      meetingServerRepository.getById(checkin.meetingId),
      attendanceServerRepository.getStatus(checkin.meetingId, checkin.memberId),
    ]);

    if (!member || !meeting) {
      return json({ error: "회원 또는 회차 정보를 찾을 수 없어요" }, 404);
    }

    const decision = decideCheckin({ config, request: checkin, existingStatus });
    switch (decision.kind) {
      case "closed":
        return json({ error: "체크인이 마감되었어요", reason: "closed" }, 409);
      case "out-of-area":
        return json(
          {
            error: `현재 위치가 모임 장소(${decision.place}) 근처가 아니에요`,
            reason: "out-of-area",
          },
          403
        );
      case "already-attended":
        return json({ ok: true, alreadyAttended: true });
      case "record":
        await attendanceServerRepository.saveMany(
          { id: meeting.id, generation: meeting.generation, round: meeting.round },
          [{ memberId: checkin.memberId, status: "present" }]
        );
        return json({ ok: true, alreadyAttended: false });
    }
  } catch (error) {
    console.error("Check-in API error:", error);
    return json({ error: "출석 기록 중 오류가 났어요" }, 500);
  }
}
