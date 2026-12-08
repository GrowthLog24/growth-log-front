import "server-only";

import { FieldValue } from "firebase-admin/firestore";
import { getAdminDb } from "@/infrastructure/firebase/admin";
import { COLLECTIONS, DOCUMENT_IDS } from "@/infrastructure/firebase/collections";
import type { CheckinConfig, CheckinLocation } from "@/domain/entities";

/**
 * 라운지 QR 체크인 설정 Repository — 서버 전용 (Firebase Admin SDK)
 *
 * `checkinConfig/current` 단일 문서를 다룹니다.
 */
export class CheckinConfigServerRepository {
  private get ref() {
    return getAdminDb()
      .collection(COLLECTIONS.CHECKIN_CONFIG)
      .doc(DOCUMENT_IDS.CHECKIN_CONFIG_CURRENT);
  }

  /**
   * 현재 체크인 설정을 조회합니다.
   *
   * @returns {Promise<CheckinConfig | null>} 설정 (없으면 null)
   */
  async getCurrent(): Promise<CheckinConfig | null> {
    const snapshot = await this.ref.get();
    return snapshot.exists ? (snapshot.data() as CheckinConfig) : null;
  }

  /**
   * 체크인 대상 회차와 개방 여부를 설정합니다.
   *
   * @param {string | null} meetingId - 체크인 회차 문서 ID (닫을 때 null 가능)
   * @param {boolean} open - 개방 여부
   */
  async setCurrent(meetingId: string | null, open: boolean): Promise<void> {
    await this.ref.set(
      {
        meetingId,
        open,
        ...(open ? { openedAt: FieldValue.serverTimestamp() } : {}),
        updatedAt: FieldValue.serverTimestamp(),
      },
      { merge: true }
    );
  }

  /**
   * 체크인 허용 장소를 지정하거나 기본값(강남구)으로 되돌립니다.
   *
   * @param {CheckinLocation | null} location - 지정 장소 (null이면 기본 판정)
   */
  async setLocation(location: CheckinLocation | null): Promise<void> {
    await this.ref.set({ location, updatedAt: FieldValue.serverTimestamp() }, { merge: true });
  }
}

export const checkinConfigServerRepository = new CheckinConfigServerRepository();
