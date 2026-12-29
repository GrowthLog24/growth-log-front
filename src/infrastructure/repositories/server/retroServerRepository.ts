import "server-only";

import { randomBytes, randomInt } from "node:crypto";
import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { getAdminDb } from "@/infrastructure/firebase/admin";
import { COLLECTIONS } from "@/infrastructure/firebase/collections";
import { isOrnamentKind, type OrnamentKind } from "@/domain/retro/ornaments";
import { RETRO_HTML_CHUNK_CHARS } from "@/domain/retro/questions";
import { assignTreeSlots, retroNameKey, splitIntoChunks, utf8ByteLength, type RetroInput } from "@/domain/retro/rules";
import { toRetroSettings, type RetroSettings } from "@/domain/retro/admin";

/** 회고 공통 정보 (HTML 본문·이름 제외) */
interface RetroBase {
  id: string;
  shuffleKey: number;
  keywords: string[];
  ornament: OrnamentKind | null;
}

/** 트리에 쓰는 회고 정보 */
export interface StoredRetro extends RetroBase {
  /** 트리 자리 번호 (처음 제출한 순서, 0부터). 숨긴 회고 자리는 비워 둡니다 */
  slot: number;
}

/** 어드민 목록에 쓰는 회고 정보 (HTML 본문 제외, 이름 포함) */
export interface AdminRetro extends RetroBase {
  name: string;
  hidden: boolean;
  /** HTML 크기 (바이트) */
  htmlBytes: number | null;
  /** 처음 제출한 시각 (ISO) */
  submittedAt: string | null;
  /** 마지막으로 바꾼 시각 (ISO) */
  updatedAt: string | null;
  /** 개인 다운로드 링크 토큰 (아직 안 만들었으면 null) */
  downloadToken: string | null;
}

/** 개인 링크로 찾은 회고 */
export interface OwnedRetro {
  id: string;
  name: string;
  keywords: string[];
}

const SETTINGS_DOC = "settings";

function toKeywords(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((k: unknown): k is string => typeof k === "string") : [];
}

/** 추측할 수 없는 개인 링크 토큰 (base64url 32자) */
function newDownloadToken(): string {
  return randomBytes(24).toString("base64url");
}

function toIso(value: unknown): string | null {
  return value instanceof Timestamp ? value.toDate().toISOString() : null;
}

/**
 * 송년회 회고 Repository — 서버 전용 (Firebase Admin SDK)
 *
 * - retros/{id}: 이름·키워드·오너먼트·순서용 난수 (트리 목록에 쓰는 가벼운 정보)
 * - retros/{id}/body/{0..n-1}: HTML 본문 조각 (회고를 열 때만 읽음, 개수는 bodyChunks)
 *
 * - retroAdmin/settings: 제출 스위치·제출 코드·참여 명단·다시 보기 기한 (어드민 전용)
 * - retros/{id}.downloadToken: 본인에게만 보내는 개인 다운로드 링크 토큰 (어드민에서 만듦)
 *
 * 이름은 운영진이 어드민에서 확인하는 용도라 getAll()에서 내려보내지 않습니다.
 * 숨긴 회고(hidden)는 트리에 나오지 않습니다.
 */
export class RetroServerRepository {
  private get collectionRef() {
    return getAdminDb().collection(COLLECTIONS.RETROS);
  }

  /**
   * 회고를 저장합니다. 같은 이름(retroNameKey 기준)으로 낸 회고가 있으면 그 회고를 새 내용으로 바꿉니다.
   * 바꿀 때는 문서 ID와 shuffleKey를 그대로 둬서 트리 번호·자리가 바뀌지 않게 합니다.
   * HTML은 사진 때문에 클 수 있어서 retros/{id}/body/{0..n-1} 조각으로 나눠 저장합니다.
   *
   * @param {RetroInput} input - 검증된 회고 입력
   * @returns {Promise<{ id: string; replaced: boolean }>} 문서 ID와 교체 여부
   * @throws {Error} 저장에 실패한 경우
   */
  async submit(input: RetroInput): Promise<{ id: string; replaced: boolean }> {
    const db = getAdminDb();
    const nameKey = retroNameKey(input.name);
    const chunks = splitIntoChunks(input.html, RETRO_HTML_CHUNK_CHARS);
    return db.runTransaction(async (tx) => {
      const existing = await tx.get(this.collectionRef.where("nameKey", "==", nameKey).limit(1));
      const fields = {
        name: input.name,
        nameKey,
        keywords: input.keywords,
        ornament: input.ornament,
        bodyChunks: chunks.length,
        htmlBytes: utf8ByteLength(input.html),
        updatedAt: FieldValue.serverTimestamp(),
      };

      const replaced = !existing.empty;
      const docRef = replaced ? existing.docs[0].ref : this.collectionRef.doc();
      if (replaced) {
        const before = existing.docs[0].data().bodyChunks;
        const oldCount = typeof before === "number" ? before : 0;
        tx.update(docRef, fields);
        for (let i = chunks.length; i < oldCount; i++) {
          tx.delete(docRef.collection("body").doc(String(i)));
        }
      } else {
        tx.set(docRef, {
          ...fields,
          shuffleKey: randomInt(0, 2 ** 47) / 2 ** 47,
          hidden: false,
          submittedAt: FieldValue.serverTimestamp(),
        });
      }
      for (let i = 0; i < chunks.length; i++) {
        tx.set(docRef.collection("body").doc(String(i)), { html: chunks[i] });
      }
      return { id: docRef.id, replaced };
    });
  }

  /**
   * 트리에 다는 회고의 목록 정보를 가져옵니다 (HTML 본문·이름 제외, 숨긴 회고 제외).
   *
   * @returns {Promise<StoredRetro[]>} 저장된 회고 (순서 보장 없음)
   */
  async getAll(): Promise<StoredRetro[]> {
    const all = await this.listForAdmin();
    // 숨긴 회고까지 넣어 자리를 정해야, 숨기거나 다시 보여도 다른 오너먼트 자리가 그대로입니다
    const slots = assignTreeSlots(all);
    const result: StoredRetro[] = [];
    for (const retro of all) {
      if (retro.hidden) continue;
      result.push({
        id: retro.id,
        shuffleKey: retro.shuffleKey,
        keywords: retro.keywords,
        ornament: retro.ornament,
        slot: slots.get(retro.id) ?? 0,
      });
    }
    return result;
  }

  /**
   * 어드민 목록용으로 모든 회고를 가져옵니다 (숨긴 회고 포함, 이름 포함).
   *
   * @returns {Promise<AdminRetro[]>} 저장된 회고 (순서 보장 없음)
   */
  async listForAdmin(): Promise<AdminRetro[]> {
    const snapshot = await this.collectionRef.get();
    const result: AdminRetro[] = [];
    for (const doc of snapshot.docs) {
      const data = doc.data();
      result.push({
        id: doc.id,
        shuffleKey: typeof data.shuffleKey === "number" ? data.shuffleKey : 0,
        keywords: toKeywords(data.keywords),
        ornament: isOrnamentKind(data.ornament) ? data.ornament : null,
        name: typeof data.name === "string" ? data.name : "",
        hidden: data.hidden === true,
        htmlBytes: typeof data.htmlBytes === "number" ? data.htmlBytes : null,
        submittedAt: toIso(data.submittedAt),
        updatedAt: toIso(data.updatedAt),
        downloadToken: typeof data.downloadToken === "string" ? data.downloadToken : null,
      });
    }
    return result;
  }

  /**
   * 회고를 트리에서 숨기거나 다시 보이게 합니다.
   *
   * @param {string} id - 회고 ID
   * @param {boolean} hidden - 숨길지
   * @returns {Promise<void>}
   * @throws {Error} 회고가 없는 경우
   */
  async setHidden(id: string, hidden: boolean): Promise<void> {
    await this.collectionRef.doc(id).update({ hidden });
  }

  /**
   * 회고와 HTML 본문 조각을 모두 지웁니다. 되돌릴 수 없습니다.
   *
   * @param {string} id - 회고 ID
   * @returns {Promise<void>}
   */
  async delete(id: string): Promise<void> {
    await getAdminDb().recursiveDelete(this.collectionRef.doc(id));
  }

  /**
   * 개인 다운로드 링크 토큰이 없는 회고에 토큰을 만들어 줍니다. 이미 있는 토큰은 그대로 둡니다.
   *
   * @returns {Promise<number>} 새로 만든 개수
   */
  async ensureDownloadTokens(): Promise<number> {
    const snapshot = await this.collectionRef.get();
    const batch = getAdminDb().batch();
    let created = 0;
    for (const doc of snapshot.docs) {
      if (typeof doc.data().downloadToken === "string") continue;
      batch.update(doc.ref, { downloadToken: newDownloadToken() });
      created++;
    }
    if (created > 0) await batch.commit();
    return created;
  }

  /**
   * 회고 하나의 개인 다운로드 링크 토큰을 새로 만듭니다. 예전 링크는 더 이상 열리지 않습니다.
   *
   * @param {string} id - 회고 ID
   * @returns {Promise<void>}
   * @throws {Error} 회고가 없는 경우
   */
  async regenerateDownloadToken(id: string): Promise<void> {
    await this.collectionRef.doc(id).update({ downloadToken: newDownloadToken() });
  }

  /**
   * 개인 다운로드 링크 토큰으로 회고를 찾습니다. 숨긴 회고도 본인은 받을 수 있게 찾습니다.
   *
   * @param {string} token - 검증된 토큰
   * @returns {Promise<OwnedRetro | null>} 회고, 없으면 null
   */
  async findByDownloadToken(token: string): Promise<OwnedRetro | null> {
    const snapshot = await this.collectionRef.where("downloadToken", "==", token).limit(1).get();
    if (snapshot.empty) return null;
    const doc = snapshot.docs[0];
    const data = doc.data();
    return {
      id: doc.id,
      name: typeof data.name === "string" ? data.name : "",
      keywords: toKeywords(data.keywords),
    };
  }

  /**
   * 제출 설정을 가져옵니다. 아직 저장한 적이 없으면 null입니다.
   *
   * @returns {Promise<RetroSettings | null>} 제출 설정
   */
  async getSettings(): Promise<RetroSettings | null> {
    const snap = await getAdminDb().collection(COLLECTIONS.RETRO_ADMIN).doc(SETTINGS_DOC).get();
    return snap.exists ? toRetroSettings(snap.data()) : null;
  }

  /**
   * 제출 설정을 저장합니다 (병합 저장).
   *
   * @param {Partial<RetroSettings>} patch - 바꿀 설정
   * @returns {Promise<void>}
   */
  async saveSettings(patch: Partial<RetroSettings>): Promise<void> {
    await getAdminDb()
      .collection(COLLECTIONS.RETRO_ADMIN)
      .doc(SETTINGS_DOC)
      .set({ ...patch, updatedAt: FieldValue.serverTimestamp() }, { merge: true });
  }

  /**
   * 회고 HTML 본문을 가져옵니다. 나눠 저장한 조각을 순서대로 이어 붙입니다.
   *
   * @param {string} id - 회고 ID
   * @returns {Promise<string | null>} HTML, 없으면 null
   */
  async getHtml(id: string): Promise<string | null> {
    const docRef = this.collectionRef.doc(id);
    const snap = await docRef.get();
    const count = snap.data()?.bodyChunks;
    if (!snap.exists || typeof count !== "number" || count < 1) return null;

    const refs = [];
    for (let i = 0; i < count; i++) refs.push(docRef.collection("body").doc(String(i)));
    const parts = await getAdminDb().getAll(...refs);
    let html = "";
    for (const part of parts) {
      const text = part.data()?.html;
      if (typeof text !== "string") return null;
      html += text;
    }
    return html;
  }
}

export const retroServerRepository = new RetroServerRepository();
