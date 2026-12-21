"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { Rocket } from "lucide-react";
import { siteConfigRepository } from "@/infrastructure/repositories/siteConfigRepository";
import { TrackedLink } from "./TrackedLink";

/** 지원 안내 페이지 (이 페이지에서는 버튼을 숨김) */
const RECRUIT_PATH = "/recruit";

/**
 * 모집 중일 때 화면 오른쪽 아래(카톡 버튼 왼쪽)에 따라다니는 지원 버튼
 *
 * 어드민 "모집/사전등록 신청"의 모집 상태를 따릅니다.
 * 모집 중이면 "N기 지원하기 → /recruit"를 보여 주고, 모집 종료면 숨깁니다.
 */
export function RecruitFloatingButton() {
  const pathname = usePathname();
  const [generation, setGeneration] = useState<number | null>(null);

  useEffect(() => {
    const fetchConfig = async () => {
      const config = await siteConfigRepository.getSiteConfig();
      if (config?.isRecruitmentOpen && config.recruitmentGeneration) {
        setGeneration(config.recruitmentGeneration);
      }
    };
    fetchConfig();
  }, []);

  if (generation === null || pathname.startsWith(RECRUIT_PATH)) {
    return null;
  }

  return (
    <TrackedLink
      href={RECRUIT_PATH}
      eventName="cta_click"
      eventParams={{
        cta_type: "membership_application",
        cta_location: "floating_button",
        generation,
      }}
      className="fixed bottom-6 right-[92px] z-50 flex h-14 items-center gap-2 rounded-full bg-primary px-5 text-[15px] font-semibold text-white shadow-lg transition-all hover:scale-105 hover:bg-green-2 active:scale-95"
    >
      <Rocket className="h-5 w-5" aria-hidden="true" />
      {generation}기 지원하기
    </TrackedLink>
  );
}
