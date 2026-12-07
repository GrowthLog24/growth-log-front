import "server-only";

import { getAdminDb } from "@/infrastructure/firebase/admin";
import { COLLECTIONS } from "@/infrastructure/firebase/collections";
import { buildTeamDocId, buildVoteDocId } from "@/domain/hackathon/rules";
import type {
  Hackathon,
  HackathonSecrets,
  HackathonSubmission,
  HackathonVote,
} from "@/domain/hackathon/types";

type WithoutId<T> = Omit<T, "id">;

/**
 * 해커톤 Repository — 서버 전용 (Firebase Admin SDK)
 *
 * API route(팀 인증·제출·투표)에서 사용합니다.
 * 실시간 구독과 admin 화면은 클라이언트용 `hackathonRepository`를 사용합니다.
 * 시각 필드는 epoch ms(number)로 저장합니다.
 */
export class HackathonServerRepository {
  private get db() {
    return getAdminDb();
  }

  /**
   * 행사 설정을 조회합니다.
   *
   * @param {string} hackathonId - 행사 ID
   * @returns {Promise<Hackathon | null>} 행사 설정 (없으면 null)
   */
  async getConfig(hackathonId: string): Promise<Hackathon | null> {
    const snapshot = await this.db
      .collection(COLLECTIONS.HACKATHONS)
      .doc(hackathonId)
      .get();
    if (!snapshot.exists) return null;
    return { id: snapshot.id, ...snapshot.data() } as Hackathon;
  }

  /**
   * 팀 제출 코드를 조회합니다.
   *
   * @param {string} hackathonId - 행사 ID
   * @returns {Promise<HackathonSecrets | null>} 팀 코드 (없으면 null)
   */
  async getSecrets(hackathonId: string): Promise<HackathonSecrets | null> {
    const snapshot = await this.db
      .collection(COLLECTIONS.HACKATHON_SECRETS)
      .doc(hackathonId)
      .get();
    return snapshot.exists ? (snapshot.data() as HackathonSecrets) : null;
  }

  /**
   * 팀 제출물을 조회합니다.
   *
   * @param {string} hackathonId - 행사 ID
   * @param {string} teamId - 팀 ID
   * @returns {Promise<HackathonSubmission | null>} 제출물 (없으면 null)
   */
  async getSubmission(
    hackathonId: string,
    teamId: string
  ): Promise<HackathonSubmission | null> {
    const snapshot = await this.db
      .collection(COLLECTIONS.HACKATHON_SUBMISSIONS)
      .doc(buildTeamDocId(hackathonId, teamId))
      .get();
    if (!snapshot.exists) return null;
    return { id: snapshot.id, ...snapshot.data() } as HackathonSubmission;
  }

  /**
   * 팀 제출물을 처음 한 번만 저장합니다 (팀당 1회 제출).
   * 트랜잭션으로 동시 요청에서도 1회를 보장합니다.
   *
   * @param {WithoutId<HackathonSubmission>} submission - 저장할 제출물
   * @returns {Promise<boolean>} 저장했으면 true, 이미 제출물이 있으면 false
   */
  async createSubmission(submission: WithoutId<HackathonSubmission>): Promise<boolean> {
    const ref = this.db
      .collection(COLLECTIONS.HACKATHON_SUBMISSIONS)
      .doc(buildTeamDocId(submission.hackathonId, submission.teamId));

    return this.db.runTransaction(async (transaction) => {
      const existing = await transaction.get(ref);
      if (existing.exists) return false;
      transaction.set(ref, submission);
      return true;
    });
  }

  /**
   * 회원이 이미 투표했는지 확인합니다.
   *
   * @param {string} hackathonId - 행사 ID
   * @param {string} memberId - 회원 ID
   * @returns {Promise<boolean>} 투표 기록이 있으면 true
   */
  async hasVoted(hackathonId: string, memberId: string): Promise<boolean> {
    const snapshot = await this.db
      .collection(COLLECTIONS.HACKATHON_VOTES)
      .doc(buildVoteDocId(hackathonId, memberId))
      .get();
    return snapshot.exists;
  }

  /**
   * 투표를 기록합니다. 트랜잭션으로 동시 요청에서도 회원당 1표를 보장합니다.
   *
   * @param {WithoutId<HackathonVote>} vote - 저장할 투표
   * @returns {Promise<boolean>} 저장했으면 true, 이미 투표했으면 false
   */
  async createVote(vote: WithoutId<HackathonVote>): Promise<boolean> {
    const ref = this.db
      .collection(COLLECTIONS.HACKATHON_VOTES)
      .doc(buildVoteDocId(vote.hackathonId, vote.memberId));

    return this.db.runTransaction(async (transaction) => {
      const existing = await transaction.get(ref);
      if (existing.exists) return false;
      transaction.set(ref, vote);
      return true;
    });
  }
}

export const hackathonServerRepository = new HackathonServerRepository();
