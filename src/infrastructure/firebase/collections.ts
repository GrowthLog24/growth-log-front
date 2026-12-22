/**
 * Firestore 컬렉션 경로 상수
 * PRD 문서 기반 컬렉션 구조
 */
export const COLLECTIONS = {
  /** 사용자 */
  USERS: "users",

  /** 사이트 전역 설정 */
  SITE_CONFIG: "siteConfig",

  /** 통계 데이터 */
  STATS: "stats",

  /** 공지사항 */
  NOTICES: "notices",

  /** FAQ */
  FAQS: "faqs",

  /** FAQ 카테고리 */
  FAQ_CATEGORIES: "faqCategories",

  /** 모집 정보 (기수별) */
  RECRUITMENTS: "recruitments",

  /** 활동 */
  ACTIVITIES: "activities",

  /** 미디어 라이브러리 */
  MEDIA: "media",

  /** 멤버 후기 */
  TESTIMONIALS: "testimonials",

  /** 사전등록 폼 설정 */
  PRE_REGISTRATION_CONFIG: "preRegistrationConfig",

  /** 사전등록 폼 필드 */
  PRE_REGISTRATION_FORM_FIELDS: "preRegistrationFormFields",

  /** 사전등록 제출 데이터 */
  PRE_REGISTRATIONS: "preRegistrations",

  /** 월별 일정 */
  MONTHLY_SCHEDULES: "monthlySchedules",

  /** 커뮤니티 블로그 */
  COMMUNITY_BLOGS: "communityBlogs",

  /** 멤버 */
  MEMBERS: "members",

  /** 행사 */
  EVENTS: "events",

  /** 수상 내역 */
  AWARDS: "awards",

  /** 정기모임 회차 */
  MEETINGS: "meetings",

  /** 정기모임 출결 기록 */
  ATTENDANCES: "attendances",

  /** 송년회 회고 (서버 전용, 이름은 트리에 노출하지 않음) */
  RETROS: "retros",

  /** 송년회 회고 제출 설정·참여 명단 (서버 전용, 제출 코드가 들어 있음) */
  RETRO_ADMIN: "retroAdmin",

  /** 송년회 밸런스게임 (서버 전용) */
  BALANCE_GAME: "balanceGame",

  /** 홍보물 QR 링크 */
  PROMOTION_LINKS: "promotionLinks",

  /** 홍보물 QR 스캔 기록 */
  PROMOTION_LINK_SCANS: "promotionLinkScans",

  /** 방송대 홍보 게시판 (서버 전용) */
  KNOU_BOARDS: "knouBoards",

  /** 방송대 홍보 회차별 게시 기록 (서버 전용, 문서 ID: `${boardId}_r${round}`) */
  KNOU_POSTINGS: "knouPostings",
  KNOU_CAMPAIGNS: "knouCampaigns",

  /** 라운지 QR 체크인 설정 (현재 체크인 중인 회차 등) */
  CHECKIN_CONFIG: "checkinConfig",

  /** 해커톤 행사 설정 */
  HACKATHONS: "hackathons",

  /** 해커톤 팀 제출 코드 (공개 화면에서 읽지 않음) */
  HACKATHON_SECRETS: "hackathonSecrets",

  /** 해커톤 팀 제출물 */
  HACKATHON_SUBMISSIONS: "hackathonSubmissions",

  /** 해커톤 AI 채점 결과 */
  HACKATHON_SCORES: "hackathonScores",

  /** 해커톤 휴먼 인정상 투표 */
  HACKATHON_VOTES: "hackathonVotes",
} as const;

/**
 * 서브컬렉션 경로 생성 헬퍼
 */
export const getSubCollection = {
  /** 활동 본문: activities/{activityId}/body/main */
  activityBody: (activityId: string) =>
    `${COLLECTIONS.ACTIVITIES}/${activityId}/body`,

  /** OT 일정: recruitments/{generationId}/otSchedules */
  otSchedules: (generationId: string | number) =>
    `${COLLECTIONS.RECRUITMENTS}/${generationId}/otSchedules`,
} as const;

/**
 * 문서 ID 상수
 */
export const DOCUMENT_IDS = {
  /** siteConfig 메인 문서 */
  SITE_CONFIG_MAIN: "main",

  /** siteConfig 홈 팝업 문서 (공개 읽기 — siteConfig 규칙을 그대로 따름) */
  SITE_CONFIG_HOME_POPUP: "homePopup",

  /** stats 메인 문서 */
  STATS_MAIN: "main",

  /** 활동 본문 메인 문서 */
  BODY_MAIN: "main",

  /** 체크인 설정 현재 문서 */
  CHECKIN_CONFIG_CURRENT: "current",
} as const;
