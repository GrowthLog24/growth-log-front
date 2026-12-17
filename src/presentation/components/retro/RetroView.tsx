import Link from "next/link";
import styles from "./retroView.module.css";

interface RetroViewProps {
  id: string;
  no: number;
  keywords: readonly string[];
}

/**
 * 회고 하나 보기. 키워드를 위에 크게 보여 주고, 멤버가 올린 HTML은 sandbox iframe으로 엽니다.
 */
export function RetroView({ id, no, keywords }: RetroViewProps) {
  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <div>
          <p className={styles.meta}>2026 그로스로그 회고 · No.{String(no).padStart(2, "0")}</p>
          <h1 className={styles.keywords}>{keywords.map((k, i) => <span key={i}>#{k}</span>)}</h1>
        </div>
        <Link className={styles.back} href="/reflection">트리로 돌아가기</Link>
      </header>
      {/* allow-same-origin 없이 열고, 원문 응답에도 CSP sandbox가 붙어 있음 */}
      <iframe className={styles.frame} title="회고 내용" sandbox="allow-scripts allow-popups" src={`/reflection/${id}/raw`} />
    </main>
  );
}
