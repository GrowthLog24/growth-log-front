/**
 * 서버 전용 Repository (Firebase Admin SDK)
 *
 * Route Handler, Server Action, NextAuth 콜백에서만 import 합니다.
 * 클라이언트 컴포넌트에서 import 하면 `server-only` 가드로 빌드가 실패합니다.
 */
export { userServerRepository } from "./userServerRepository";
export { hackathonServerRepository } from "./hackathonServerRepository";
export { memberServerRepository } from "./memberServerRepository";
export { attendanceServerRepository } from "./attendanceServerRepository";
export { preRegistrationServerRepository } from "./preRegistrationServerRepository";
export { promotionLinkServerRepository } from "./promotionLinkServerRepository";
export { meetingServerRepository } from "./meetingServerRepository";
export { checkinConfigServerRepository } from "./checkinConfigServerRepository";
export { eventServerRepository } from "./eventServerRepository";
export { knouPromotionServerRepository } from "./knouPromotionServerRepository";
