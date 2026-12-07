import "server-only";

import { FieldValue } from "firebase-admin/firestore";
import { getAdminDb } from "@/infrastructure/firebase/admin";
import { COLLECTIONS } from "@/infrastructure/firebase/collections";
import type { IUserRepository } from "@/domain/repositories";
import type { User } from "@/domain/entities";

/**
 * 사용자 Repository — 서버 전용 (Firebase Admin SDK)
 *
 * NextAuth 콜백 등 서버에서만 사용합니다. 문서 ID는 이메일입니다.
 */
export class UserServerRepository implements IUserRepository {
  private doc(email: string) {
    return getAdminDb().collection(COLLECTIONS.USERS).doc(email);
  }

  /**
   * 이메일로 사용자를 조회합니다.
   *
   * @param {string} email - 사용자 이메일 (문서 ID)
   * @returns {Promise<User | null>} 사용자 (없으면 null)
   */
  async getUserByEmail(email: string): Promise<User | null> {
    const snapshot = await this.doc(email).get();
    if (!snapshot.exists) return null;
    return snapshot.data() as User;
  }

  /**
   * 새 사용자를 생성합니다. 같은 이메일 문서가 있으면 덮어씁니다.
   *
   * @param {Omit<User, "createdAt" | "updatedAt">} user - 생성할 사용자
   * @returns {Promise<User>} 생성된 사용자
   * @throws {Error} 생성 직후 조회에 실패한 경우
   */
  async createUser(user: Omit<User, "createdAt" | "updatedAt">): Promise<User> {
    await this.doc(user.email).set({
      ...user,
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });

    const created = await this.getUserByEmail(user.email);
    if (!created) {
      throw new Error("Failed to create user");
    }
    return created;
  }

  /**
   * 사용자 정보를 부분 수정합니다.
   *
   * @param {string} email - 사용자 이메일 (문서 ID)
   * @param {Partial<Omit<User, "email" | "createdAt">>} data - 수정할 필드
   */
  async updateUser(
    email: string,
    data: Partial<Omit<User, "email" | "createdAt">>
  ): Promise<void> {
    await this.doc(email).update({
      ...data,
      updatedAt: FieldValue.serverTimestamp(),
    });
  }

  /**
   * 관리자(admin) 여부를 확인합니다.
   *
   * @param {string} email - 사용자 이메일
   * @returns {Promise<boolean>} role이 admin이면 true
   */
  async isAdmin(email: string): Promise<boolean> {
    const user = await this.getUserByEmail(email);
    return user?.role === "admin";
  }
}

export const userServerRepository = new UserServerRepository();
