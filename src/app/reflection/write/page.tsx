import type { Metadata } from "next";
import { HolidayBackdrop } from "@/presentation/components/retro/HolidayBackdrop";
import { RetroWriteForm } from "@/presentation/components/retro/RetroWriteForm";
import styles from "@/presentation/components/retro/retroWrite.module.css";
import { loadRetroPublicStatus } from "../status";

export const metadata: Metadata = {
  title: "2026 회고 쓰기",
  description: "그로스로그 6기 송년회 회고 쓰기",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

/** 양옆에 매달린 오너먼트 (가운데 글 영역은 비움) */
const HANGINGS = [
  { x: 70, len: 120, r: 16, color: "gold" },
  { x: 170, len: 60, r: 11, color: "red" },
  { x: 1270, len: 80, r: 12, color: "red" },
  { x: 1370, len: 150, r: 18, color: "gold" },
] as const;

/**
 * 회고 작성 (/reflection/write)
 */
export default async function RetroWritePage() {
  const status = await loadRetroPublicStatus();
  return (
    <div className={styles.page}>
      <div className={styles.backdrop}>
        <HolidayBackdrop cover hangings={HANGINGS} />
      </div>
      <RetroWriteForm status={status} />
    </div>
  );
}
