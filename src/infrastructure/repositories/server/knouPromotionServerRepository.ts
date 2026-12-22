import "server-only";

import { FieldValue } from "firebase-admin/firestore";
import { getAdminDb } from "@/infrastructure/firebase/admin";
import { COLLECTIONS } from "@/infrastructure/firebase/collections";
import { assertDocumentId } from "./adminWrites";
import {
  buildBoardSnapshot,
  campaignDocId,
  campaignLabel,
  postingDocId,
  reconcilePostings,
  sortCampaigns,
  type KnouBoardDoc,
  type KnouBoardInput,
  type KnouBoardView,
  type KnouCampaign,
  type KnouCampaignDoc,
  type KnouListedPost,
  type KnouPostingDoc,
  type WithId,
} from "@/domain/knouPromotion/records";

/** 저장소에서 꺼낸 문서에서 서버 시각 필드를 떼어 냅니다 (클라이언트로 Timestamp를 넘기지 않기 위함). */
const SERVER_ONLY_FIELDS = ["createdAt", "updatedAt", "recordedBy"];

function withoutTimestamps<T>(data: FirebaseFirestore.DocumentData): T {
  const rest: FirebaseFirestore.DocumentData = { ...data };
  for (const key of SERVER_ONLY_FIELDS) delete rest[key];
  return rest as T;
}

/**
 * 방송대 홍보 게시판·게시 기록 Repository — 서버 전용 (Firebase Admin SDK)
 *
 * 두 컬렉션 모두 클라이언트 보안 규칙을 열지 않으므로 이 Repository(= Server Action)로만 읽고 씁니다.
 */
export class KnouPromotionServerRepository {
  private get db() {
    return getAdminDb();
  }

  /**
   * 홍보 묶음 목록과, 고른 묶음의 게시 기록을 합친 게시판 스냅샷을 읽습니다.
   *
   * @param {string | null} campaignId - 보고 싶은 홍보 묶음 (없거나 존재하지 않으면 최신 기수 묶음)
   * @returns {Promise<KnouBoardView>} 묶음 목록 + 게시판 스냅샷
   */
  async getView(campaignId: string | null): Promise<KnouBoardView> {
    const [boardSnapshot, campaigns] = await Promise.all([
      this.db.collection(COLLECTIONS.KNOU_BOARDS).get(),
      this.listCampaigns(),
    ]);
    const selected = campaigns.find((campaign) => campaign.id === campaignId) ?? campaigns[0] ?? null;

    const postingSnapshot = selected
      ? await this.db.collection(COLLECTIONS.KNOU_POSTINGS).where("campaignId", "==", selected.id).get()
      : null;

    const boards: WithId<KnouBoardDoc>[] = boardSnapshot.docs.map((doc) => ({
      id: doc.id,
      data: withoutTimestamps<KnouBoardDoc>(doc.data()),
    }));
    const postings: WithId<KnouPostingDoc>[] = (postingSnapshot?.docs ?? []).map((doc) => ({
      id: doc.id,
      data: withoutTimestamps<KnouPostingDoc>(doc.data()),
    }));

    return {
      campaigns,
      campaignId: selected?.id ?? null,
      snapshot: buildBoardSnapshot(boards, postings, new Date().toISOString()),
    };
  }

  /**
   * 홍보 묶음을 최신 기수부터 읽습니다.
   *
   * @returns {Promise<KnouCampaign[]>} 정렬된 홍보 묶음
   */
  async listCampaigns(): Promise<KnouCampaign[]> {
    const snapshot = await this.db.collection(COLLECTIONS.KNOU_CAMPAIGNS).get();
    const campaigns: KnouCampaign[] = snapshot.docs.map((doc) => {
      const data = withoutTimestamps<KnouCampaignDoc>(doc.data());
      return { id: doc.id, ...data, label: campaignLabel(data) };
    });
    return sortCampaigns(campaigns);
  }

  /**
   * 홍보 묶음을 만듭니다. 같은 기수·종류 묶음이 이미 있으면 새로 만들지 않고 그 ID를 돌려줍니다.
   *
   * @param {KnouCampaignDoc} data - 검증된 홍보 묶음
   * @returns {Promise<string>} 홍보 묶음 ID
   */
  async ensureCampaign(data: KnouCampaignDoc): Promise<string> {
    const id = assertDocumentId(campaignDocId(data));
    const ref = this.db.collection(COLLECTIONS.KNOU_CAMPAIGNS).doc(id);
    await this.db.runTransaction(async (transaction) => {
      const existing = await transaction.get(ref);
      if (!existing.exists) transaction.create(ref, { ...data, createdAt: FieldValue.serverTimestamp() });
    });
    return id;
  }

  /**
   * 게시판을 저장합니다. ID가 없으면 목록 맨 뒤에 새로 만들고, 있으면 정렬 순서는 그대로 두고 수정합니다.
   *
   * @param {string | null} id - 수정할 게시판 ID (새로 만들 때 null)
   * @param {KnouBoardInput} data - 검증된 게시판 필드
   * @returns {Promise<string>} 저장된 게시판 ID
   * @throws {Error} 수정할 게시판이 없는 경우
   */
  async saveBoard(id: string | null, data: KnouBoardInput): Promise<string> {
    const collection = this.db.collection(COLLECTIONS.KNOU_BOARDS);
    if (id === null) {
      const last = await collection.orderBy("sortOrder", "desc").limit(1).get();
      const lastOrder = Number(last.docs[0]?.get("sortOrder") ?? 0);
      const ref = await collection.add({
        ...data,
        sortOrder: lastOrder + 10,
        createdAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      });
      return ref.id;
    }

    // update()는 문서가 없으면 실패하므로, 삭제된 게시판이 다시 생기지 않습니다.
    await collection.doc(assertDocumentId(id)).update({ ...data, updatedAt: FieldValue.serverTimestamp() });
    return id;
  }

  /**
   * 게시판 목록 1페이지 확인 결과를 저장합니다 (1p 게시 여부·확인일만 바꿈).
   *
   * @param {string} id - 게시판 ID
   * @param {"O" | "X"} firstPageStatus - 1페이지에 그로스로그 글이 있으면 O
   * @param {string} lastChecked - 확인일 (YYYY-MM-DD)
   * @throws {Error} 게시판이 없는 경우
   */
  async saveFirstPageCheck(id: string, firstPageStatus: "O" | "X", lastChecked: string): Promise<void> {
    await this.db
      .collection(COLLECTIONS.KNOU_BOARDS)
      .doc(assertDocumentId(id))
      .update({ firstPageStatus, lastChecked, updatedAt: FieldValue.serverTimestamp() });
  }

  /**
   * 방송대 목록에서 읽은 글로 게시 기록의 조회수와 링크를 맞춥니다 (모든 홍보 묶음 대상).
   *
   * @param {string} id - 게시판 ID
   * @param {readonly KnouListedPost[]} posts - 그 게시판의 그로스로그 글
   */
  async syncPostings(id: string, posts: readonly KnouListedPost[]): Promise<void> {
    const snapshot = await this.db
      .collection(COLLECTIONS.KNOU_POSTINGS)
      .where("boardId", "==", assertDocumentId(id))
      .get();
    const postings = snapshot.docs.map((doc) => ({ id: doc.id, data: withoutTimestamps<KnouPostingDoc>(doc.data()) }));
    const changes = reconcilePostings(postings, posts);
    if (changes.length === 0) return;

    const batch = this.db.batch();
    for (const { id: postingId, data } of changes) {
      batch.update(this.db.collection(COLLECTIONS.KNOU_POSTINGS).doc(postingId), {
        ...data,
        updatedAt: FieldValue.serverTimestamp(),
      });
    }
    await batch.commit();
  }

  /**
   * 게시판과 그 게시판의 게시 기록을 함께 삭제합니다.
   *
   * @param {string} id - 게시판 ID
   */
  async deleteBoard(id: string): Promise<void> {
    const boardId = assertDocumentId(id);
    const postings = await this.db
      .collection(COLLECTIONS.KNOU_POSTINGS)
      .where("boardId", "==", boardId)
      .get();

    const batch = this.db.batch();
    for (const doc of postings.docs) batch.delete(doc.ref);
    batch.delete(this.db.collection(COLLECTIONS.KNOU_BOARDS).doc(boardId));
    await batch.commit();
  }

  /**
   * 차수 게시 기록을 저장합니다. 같은 게시판·홍보 묶음·차수 기록이 있으면 덮어씁니다.
   *
   * @param {KnouPostingDoc} data - 검증된 게시 기록
   * @param {string} recordedBy - 기록한 운영진 이메일
   * @throws {Error} 게시판이나 홍보 묶음이 존재하지 않는 경우
   */
  async savePosting(data: KnouPostingDoc, recordedBy: string): Promise<void> {
    const boardId = assertDocumentId(data.boardId);
    const campaignId = assertDocumentId(data.campaignId);
    const [board, campaign] = await Promise.all([
      this.db.collection(COLLECTIONS.KNOU_BOARDS).doc(boardId).get(),
      this.db.collection(COLLECTIONS.KNOU_CAMPAIGNS).doc(campaignId).get(),
    ]);
    if (!board.exists) throw new Error("게시판을 찾을 수 없습니다.");
    if (!campaign.exists) throw new Error("홍보 묶음을 찾을 수 없습니다.");

    await this.db
      .collection(COLLECTIONS.KNOU_POSTINGS)
      .doc(assertDocumentId(postingDocId(boardId, campaignId, data.round)))
      .set({ ...data, recordedBy, updatedAt: FieldValue.serverTimestamp() });
  }

  /**
   * 회차 게시 기록을 삭제합니다.
   *
   * @param {string} boardId - 게시판 ID
   * @param {string} campaignId - 홍보 묶음 ID
   * @param {number} round - 차수
   */
  async deletePosting(boardId: string, campaignId: string, round: number): Promise<void> {
    await this.db
      .collection(COLLECTIONS.KNOU_POSTINGS)
      .doc(assertDocumentId(postingDocId(assertDocumentId(boardId), assertDocumentId(campaignId), round)))
      .delete();
  }
}

export const knouPromotionServerRepository = new KnouPromotionServerRepository();
