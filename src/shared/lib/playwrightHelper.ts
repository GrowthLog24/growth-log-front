/** 운영진 PC에서 실행되는 Growth Log 연결 앱(Electron, Playwright 기반) 로컬 서버 주소 */
export const PLAYWRIGHT_HELPER_URL = "http://127.0.0.1:4317";
export const PLAYWRIGHT_HELPER_PROTOCOL = "growthlog-connector";
export const PLAYWRIGHT_HELPER_TOKEN_KEY = "growth-log-connector-token";
export const PLAYWRIGHT_HELPER_DOWNLOAD_URL =
  process.env.NEXT_PUBLIC_CONNECTOR_DOWNLOAD_URL ?? "";

export type PlaywrightHelperStatus = "checking" | "connected" | "pairing" | "missing" | "error";

export type TistoryAttachment = {
  id: string;
  name: string;
  dataUrl: string;
};

export type TistoryDraftRequest = {
  blogUrl: string;
  category: string;
  title: string;
  html: string;
  tags: string[];
  attachments: TistoryAttachment[];
};

export type TistoryDraftJob = Omit<TistoryDraftRequest, "blogUrl" | "category"> & {
  source: string;
  status: "ready" | "running" | "done" | "failed";
  message: string;
};

export type HelperResult = {
  ok: boolean;
  authorized?: boolean;
  status?: string;
  code?: string;
  message: string;
  pageUrl?: string;
};
