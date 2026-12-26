import {
  ClipboardList,
  Rocket,
  Megaphone,
  Users,
  Trophy,
  User,
  FileText,
  Code2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { TrackedLink } from "@/presentation/components/common/TrackedLink";

interface ProjectScheduleSectionProps {
  applyLink: string;
  ctaLabel?: string;
  generation?: number;
}

interface Milestone {
  label: string;
  date: string;
  note: string;
  icon: typeof Megaphone;
}

interface SchedulePhase {
  step: string;
  title: string;
  duration: string;
  headerIcon: typeof ClipboardList;
  milestones: Milestone[];
}

const PHASES: SchedulePhase[] = [
  {
    step: "01",
    title: "프로젝트 기획 및 팀 빌딩",
    duration: "기수 초반",
    headerIcon: ClipboardList,
    milestones: [
      {
        label: "아이디어 등록 · 홍보",
        date: "정기모임 전 · 슬랙 채널 안내",
        note: "누구나 제안",
        icon: Megaphone,
      },
      {
        label: "팀 빌딩",
        date: "오프라인 정기모임 현장 구성",
        note: "현장 매칭",
        icon: Users,
      },
      {
        label: "리더 OT",
        date: "팀 빌딩 직후 온라인 진행",
        note: "리더 참여",
        icon: User,
      },
    ],
  },
  {
    step: "02",
    title: "프로젝트 운영 및 발표",
    duration: "기수 중·후반",
    headerIcon: Rocket,
    milestones: [
      {
        label: "정기 개발 · 코칭",
        date: "팀별 스프린트 · 라운지/온라인",
        note: "운영진 코칭",
        icon: Code2,
      },
      {
        label: "중간 진행 공유",
        date: "오프라인 그로스톡 · 정기모임",
        note: "피드백",
        icon: FileText,
      },
      {
        label: "데모데이 최종 발표",
        date: "오프라인 정기모임 라이브 시연",
        note: "최종 발표",
        icon: Trophy,
      },
    ],
  },
];

const SPECIAL_EVENT = {
  label: "KNOU CS SW 경진대회 출전 지원",
  date: "매년 하반기(8월) · 희망 팀 대상 대회 준비 및 출전 연계",
};

function isExternalLink(href: string): boolean {
  return /^https?:\/\//.test(href);
}

export function ProjectScheduleSection({
  applyLink,
  ctaLabel = "프로젝트 참여 신청",
  generation,
}: ProjectScheduleSectionProps) {
  const external = isExternalLink(applyLink);

  return (
    <section className="py-16 md:py-20 bg-gradient-to-b from-stone-100 to-stone-50">
      <div className="container-custom">
        {/* Header */}
        <div className="flex flex-wrap items-end justify-between gap-4 mb-10">
          <div>
            <span className="inline-block text-sm font-medium text-stone-600 bg-white rounded-full px-4 py-1.5 mb-3">
              PROJECT ROADMAP
            </span>
            <h2 className="text-2xl md:text-3xl font-bold text-foreground">
              프로젝트 진행 일정
            </h2>
          </div>
          {applyLink && (
            <Button asChild className="bg-stone-800 hover:bg-stone-900">
              <TrackedLink
                href={applyLink}
                target={external ? "_blank" : undefined}
                rel={external ? "noopener noreferrer" : undefined}
                eventName="cta_click"
                eventParams={{
                  cta_type: "project_application",
                  cta_location: "project_schedule",
                  ...(generation ? { generation } : {}),
                }}
              >
                {ctaLabel}
              </TrackedLink>
            </Button>
          )}
        </div>

        {/* Phases */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-12">
          {PHASES.map((phase) => (
            <div key={phase.step}>
              {/* Phase Header */}
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-3">
                  <p className="text-2xl font-bold text-foreground">
                    {phase.step}
                  </p>
                  <h3 className="font-semibold text-foreground">{phase.title}</h3>
                  <span className="text-xs font-medium text-stone-600 bg-white rounded-full px-3 py-1">
                    {phase.duration}
                  </span>
                </div>
                <div className="w-10 h-10 rounded-full bg-white flex items-center justify-center">
                  <phase.headerIcon className="w-5 h-5 text-stone-500" />
                </div>
              </div>

              {/* Divider */}
              <div className="h-px bg-stone-300 mb-6" />

              {/* Milestones */}
              <ul className="space-y-3">
                {phase.milestones.map((m) => (
                  <li key={m.label}>
                    {/* Pill Card */}
                    <div className="flex items-center gap-4 bg-white rounded-full py-3 px-4">
                      {/* Icon */}
                      <div className="w-10 h-10 rounded-full bg-stone-100 flex items-center justify-center flex-shrink-0">
                        <m.icon className="w-4 h-4 text-stone-500" />
                      </div>

                      {/* Content */}
                      <div className="flex-1 min-w-0">
                        <p className="font-medium text-foreground">{m.label}</p>
                        <p className="text-sm text-muted-foreground">{m.date}</p>
                      </div>

                      {/* Note Chip */}
                      <span className="text-xs font-medium text-stone-600 bg-stone-100 rounded-full px-3 py-1 whitespace-nowrap flex-shrink-0">
                        {m.note}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        {/* Special Event */}
        <div className="mt-8 flex items-center gap-4 bg-stone-800 text-white rounded-full py-4 px-5">
          <div className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center flex-shrink-0">
            <Trophy className="w-5 h-5" />
          </div>
          <div className="flex-1">
            <p className="font-semibold">{SPECIAL_EVENT.label}</p>
            <p className="text-sm text-white/70">{SPECIAL_EVENT.date}</p>
          </div>
        </div>
      </div>
    </section>
  );
}
