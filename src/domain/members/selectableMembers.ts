import type { Member } from "@/domain/entities";

/**
 * 활동(성장일지·프로젝트) 작성/참여 회원 선택용 그룹 결과
 *
 * `Member.generation`은 "가입 기수"이므로, 특정 기수(예: 6기) 활동에는
 * 해당 기수 가입 회원뿐 아니라 이전 기수 정회원도 함께 참여합니다.
 */
export interface SelectableMemberGroups {
  /** 선택된 활동 기수에 가입한 활성 회원 (가나다순) */
  currentGenMembers: Member[];
  /** 다른 기수에 가입한 활성 회원 (최신 기수 우선, 같은 기수 내 가나다순) */
  otherGenMembers: Member[];
  /** 전체 선택 가능 활성 회원 (현재 기수 우선) */
  allSelectableMembers: Member[];
}

/**
 * 어드민 활동 기록 다이얼로그에서 선택할 활성 회원을 기수별로 분류합니다.
 *
 * @param members - 전체 회원 목록
 * @param targetGeneration - 활동 기수
 * @returns 현재 기수 회원과 다른 기수 회원을 분리한 선택 목록
 */
export function groupSelectableMembers(
  members: readonly Member[],
  targetGeneration: number
): SelectableMemberGroups {
  const activeMembers = members.filter((member) => member.isActive);

  const currentGenMembers = activeMembers
    .filter((member) => member.generation === targetGeneration)
    .sort((a, b) => a.memberName.localeCompare(b.memberName, "ko"));

  const otherGenMembers = activeMembers
    .filter((member) => member.generation !== targetGeneration)
    .sort(
      (a, b) =>
        b.generation - a.generation ||
        a.memberName.localeCompare(b.memberName, "ko")
    );

  return {
    currentGenMembers,
    otherGenMembers,
    allSelectableMembers: [...currentGenMembers, ...otherGenMembers],
  };
}
