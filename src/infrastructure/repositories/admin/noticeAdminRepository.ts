import type { Notice } from "@/domain/entities";
import { toActionPayload } from "@/infrastructure/firebase/actionPayload";
import {
  createNoticeAction,
  deleteNoticeAction,
  updateNoticeAction,
  updateNoticesOrderAction,
} from "@/app/admin/_actions/content";

type NoticeInput = Omit<Notice, "id" | "createdAt" | "updatedAt">;

/**
 * 공지사항 관리자 Repository
 *
 * 조회는 기존 noticeRepository를 사용하고, 쓰기는 Server Action(서버 권한 검증)으로 처리합니다.
 */
export class NoticeAdminRepository {
  /**
   * 공지사항 생성
   */
  async createNotice(data: NoticeInput): Promise<string> {
    return createNoticeAction(toActionPayload(data));
  }

  /**
   * 공지사항 수정
   */
  async updateNotice(id: string, data: Partial<NoticeInput>): Promise<void> {
    await updateNoticeAction(id, toActionPayload(data));
  }

  /**
   * 공지사항 삭제
   */
  async deleteNotice(id: string): Promise<void> {
    await deleteNoticeAction(id);
  }

  /**
   * 고정 상태 토글
   */
  async togglePinned(id: string, isPinned: boolean): Promise<void> {
    await this.updateNotice(id, { isPinned });
  }

  /**
   * 공지사항 순서 일괄 변경
   */
  async updateNoticesOrder(orders: { id: string; sortOrder: number }[]): Promise<void> {
    await updateNoticesOrderAction(orders);
  }
}

export const noticeAdminRepository = new NoticeAdminRepository();
