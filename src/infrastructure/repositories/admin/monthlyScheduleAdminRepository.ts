import { collection, getDocs, orderBy, query } from "firebase/firestore";
import { db, COLLECTIONS } from "@/infrastructure/firebase";
import type { MonthlySchedule } from "@/domain/entities";
import { DEFAULT_MONTHLY_SCHEDULES } from "../monthlyScheduleRepository";
import {
  saveMonthlyScheduleAction,
  saveMonthlySchedulesAction,
} from "@/app/admin/_actions/content";

/**
 * 월별 일정 관리자 Repository
 *
 * 조회는 클라이언트 SDK, 쓰기는 Server Action(서버 권한 검증)으로 처리합니다.
 */
export class MonthlyScheduleAdminRepository {
  private schedulesRef = collection(db, COLLECTIONS.MONTHLY_SCHEDULES);

  /**
   * 모든 월별 일정 조회
   */
  async getSchedules(): Promise<MonthlySchedule[]> {
    try {
      const q = query(this.schedulesRef, orderBy("phase", "asc"));
      const snapshot = await getDocs(q);

      if (snapshot.empty) {
        return DEFAULT_MONTHLY_SCHEDULES;
      }

      return snapshot.docs.map((doc) => ({
        phase: doc.data().phase,
        months: doc.data().months,
        activities: doc.data().activities || [],
      }));
    } catch (error) {
      console.error("Failed to fetch monthly schedules:", error);
      return DEFAULT_MONTHLY_SCHEDULES;
    }
  }

  /**
   * 월별 일정 업데이트 (전체 저장)
   */
  async updateSchedules(schedules: MonthlySchedule[]): Promise<void> {
    await saveMonthlySchedulesAction(schedules);
  }

  /**
   * 단일 월별 일정 업데이트
   */
  async updateSchedule(schedule: MonthlySchedule): Promise<void> {
    await saveMonthlyScheduleAction(schedule);
  }

  /**
   * 기본값으로 초기화
   */
  async initializeDefaults(): Promise<void> {
    await this.updateSchedules(DEFAULT_MONTHLY_SCHEDULES);
  }
}

export const monthlyScheduleAdminRepository = new MonthlyScheduleAdminRepository();
