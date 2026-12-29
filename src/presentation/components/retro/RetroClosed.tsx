import { formatKstDeadline } from "@/domain/retro/time";
import styles from "./retroView.module.css";

interface RetroClosedProps {
  /** 다시 보기 기한 (ISO) */
  viewUntil: string | null;
}

/**
 * 다시 보기 기한이 지났을 때 트리·회고 보기·개인 링크 대신 보여 주는 안내
 */
export function RetroClosed({ viewUntil }: RetroClosedProps) {
  return (
    <main className={styles.closed}>
      <h1>회고 다시 보기 기간이 끝났어요</h1>
      <p>
        {viewUntil ? `${formatKstDeadline(viewUntil)}까지 열어 두었어요. ` : ""}
        함께 회고해 주셔서 고마워요!
      </p>
    </main>
  );
}
