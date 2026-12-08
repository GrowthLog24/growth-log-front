import {
  collection,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  where,
  type Unsubscribe,
} from "firebase/firestore";
import { db, COLLECTIONS } from "@/infrastructure/firebase";
import { buildTeamDocId, buildVoteDocId } from "@/domain/hackathon/rules";
import type {
  Hackathon,
  HackathonScore,
  HackathonSubmission,
  HackathonVote,
} from "@/domain/hackathon/types";

/**
 * 해커톤 Repository
 *
 * 공개 화면(제출·대시보드·투표)과 admin 화면의 조회·실시간 구독에 사용한다. (읽기 전용)
 * 쓰기와 팀 코드 조회는 서버(hackathonServerRepository, admin Server Action)가 담당한다.
 * 시각 필드는 epoch ms(number)로 저장하므로 직렬화 변환이 필요 없다.
 */
export class HackathonRepository {
  private configRef(hackathonId: string) {
    return doc(db, COLLECTIONS.HACKATHONS, hackathonId);
  }

  /** 행사 설정 조회 (없으면 null) */
  async getConfig(hackathonId: string): Promise<Hackathon | null> {
    const snapshot = await getDoc(this.configRef(hackathonId));
    if (!snapshot.exists()) return null;
    return { id: snapshot.id, ...snapshot.data() } as Hackathon;
  }

  /** 행사 설정 실시간 구독 */
  subscribeConfig(
    hackathonId: string,
    onChange: (config: Hackathon | null) => void,
    onError?: (error: Error) => void
  ): Unsubscribe {
    return onSnapshot(
      this.configRef(hackathonId),
      (snapshot) =>
        onChange(
          snapshot.exists()
            ? ({ id: snapshot.id, ...snapshot.data() } as Hackathon)
            : null
        ),
      onError
    );
  }

  /** 팀 제출물 조회 */
  async getSubmission(
    hackathonId: string,
    teamId: string
  ): Promise<HackathonSubmission | null> {
    const snapshot = await getDoc(
      doc(db, COLLECTIONS.HACKATHON_SUBMISSIONS, buildTeamDocId(hackathonId, teamId))
    );
    if (!snapshot.exists()) return null;
    return { id: snapshot.id, ...snapshot.data() } as HackathonSubmission;
  }

  /** 행사의 전체 제출물 조회 */
  async listSubmissions(hackathonId: string): Promise<HackathonSubmission[]> {
    const snapshot = await getDocs(
      query(
        collection(db, COLLECTIONS.HACKATHON_SUBMISSIONS),
        where("hackathonId", "==", hackathonId)
      )
    );
    return snapshot.docs.map(
      (d) => ({ id: d.id, ...d.data() }) as HackathonSubmission
    );
  }

  /** 행사의 제출물 실시간 구독 */
  subscribeSubmissions(
    hackathonId: string,
    onChange: (submissions: HackathonSubmission[]) => void,
    onError?: (error: Error) => void
  ): Unsubscribe {
    return onSnapshot(
      query(
        collection(db, COLLECTIONS.HACKATHON_SUBMISSIONS),
        where("hackathonId", "==", hackathonId)
      ),
      (snapshot) =>
        onChange(
          snapshot.docs.map((d) => ({ id: d.id, ...d.data() }) as HackathonSubmission)
        ),
      onError
    );
  }

  /** AI 채점 결과 실시간 구독 (admin, 그리고 scoresPublic일 때 대시보드) */
  subscribeScores(
    hackathonId: string,
    onChange: (scores: HackathonScore[]) => void,
    onError?: (error: Error) => void
  ): Unsubscribe {
    return onSnapshot(
      query(
        collection(db, COLLECTIONS.HACKATHON_SCORES),
        where("hackathonId", "==", hackathonId)
      ),
      (snapshot) =>
        onChange(snapshot.docs.map((d) => ({ id: d.id, ...d.data() }) as HackathonScore)),
      onError
    );
  }

  /** 투표 실시간 구독 (admin 전용) */
  subscribeVotes(
    hackathonId: string,
    onChange: (votes: HackathonVote[]) => void,
    onError?: (error: Error) => void
  ): Unsubscribe {
    return onSnapshot(
      query(
        collection(db, COLLECTIONS.HACKATHON_VOTES),
        where("hackathonId", "==", hackathonId)
      ),
      (snapshot) =>
        onChange(snapshot.docs.map((d) => ({ id: d.id, ...d.data() }) as HackathonVote)),
      onError
    );
  }

  /** 회원이 이미 투표했는지 */
  async hasVoted(hackathonId: string, memberId: string): Promise<boolean> {
    const snapshot = await getDoc(
      doc(db, COLLECTIONS.HACKATHON_VOTES, buildVoteDocId(hackathonId, memberId))
    );
    return snapshot.exists();
  }
}

export const hackathonRepository = new HackathonRepository();
