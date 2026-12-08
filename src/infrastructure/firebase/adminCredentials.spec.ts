import { describe, expect, it } from "vitest";
import { readAdminCredentials } from "./adminCredentials";

const PEM_ESCAPED = "-----BEGIN PRIVATE KEY-----\\nABC\\n-----END PRIVATE KEY-----\\n";
const PEM = "-----BEGIN PRIVATE KEY-----\nABC\n-----END PRIVATE KEY-----";

describe("readAdminCredentials", () => {
  it("환경변수에서 자격증명을 읽고 private key의 \\n을 줄바꿈으로 바꾼다", () => {
    expect(
      readAdminCredentials({
        FIREBASE_ADMIN_PROJECT_ID: "growth-log",
        FIREBASE_ADMIN_CLIENT_EMAIL: "admin@growth-log.iam.gserviceaccount.com",
        FIREBASE_ADMIN_PRIVATE_KEY: PEM_ESCAPED,
      })
    ).toEqual({
      projectId: "growth-log",
      clientEmail: "admin@growth-log.iam.gserviceaccount.com",
      privateKey: PEM,
    });
  });

  it("이미 실제 줄바꿈이 들어간 private key는 그대로 사용한다", () => {
    const result = readAdminCredentials({
      FIREBASE_ADMIN_PROJECT_ID: "growth-log",
      FIREBASE_ADMIN_CLIENT_EMAIL: "a@b.com",
      FIREBASE_ADMIN_PRIVATE_KEY: PEM,
    });
    expect(result.privateKey).toBe(PEM);
  });

  it("값을 감싼 따옴표를 제거한다", () => {
    const result = readAdminCredentials({
      FIREBASE_ADMIN_PROJECT_ID: "growth-log",
      FIREBASE_ADMIN_CLIENT_EMAIL: "a@b.com",
      FIREBASE_ADMIN_PRIVATE_KEY: `"${PEM_ESCAPED}"`,
    });
    expect(result.privateKey).toBe(PEM);
  });

  it("FIREBASE_ADMIN_PROJECT_ID가 없으면 NEXT_PUBLIC_FIREBASE_PROJECT_ID를 사용한다", () => {
    const result = readAdminCredentials({
      NEXT_PUBLIC_FIREBASE_PROJECT_ID: "public-project",
      FIREBASE_ADMIN_CLIENT_EMAIL: "a@b.com",
      FIREBASE_ADMIN_PRIVATE_KEY: PEM,
    });
    expect(result.projectId).toBe("public-project");
  });

  it("필수 값이 모두 없으면 누락된 변수 이름을 담아 에러를 던진다", () => {
    expect(() => readAdminCredentials({})).toThrow(
      "FIREBASE_ADMIN_PROJECT_ID, FIREBASE_ADMIN_CLIENT_EMAIL, FIREBASE_ADMIN_PRIVATE_KEY"
    );
  });

  it("빈 문자열과 공백만 있는 값도 누락으로 처리한다", () => {
    expect(() =>
      readAdminCredentials({
        FIREBASE_ADMIN_PROJECT_ID: "growth-log",
        FIREBASE_ADMIN_CLIENT_EMAIL: "   ",
        FIREBASE_ADMIN_PRIVATE_KEY: "",
      })
    ).toThrow("FIREBASE_ADMIN_CLIENT_EMAIL, FIREBASE_ADMIN_PRIVATE_KEY");
  });
});
