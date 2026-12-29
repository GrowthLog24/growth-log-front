import Link from "next/link";
import styles from "./retroView.module.css";

interface RetroViewProps {
  id: string;
  /** 키워드 위 작은 글씨 (예: "2026 그로스로그 회고 · No.07") */
  meta: string;
  keywords: readonly string[];
  /** 있으면 "HTML로 내려받기" 버튼을 보여 줌 (개인 링크 화면) */
  downloadHref?: string;
}

/**
 * 회고 하나 보기. 키워드를 위에 크게 보여 주고, 멤버가 올린 HTML은 sandbox iframe으로 엽니다.
 */
export function RetroView({ id, meta, keywords, downloadHref }: RetroViewProps) {
  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <div>
          <p className={styles.meta}>{meta}</p>
          <h1 className={styles.keywords}>{keywords.map((k, i) => <span key={i}>#{k}</span>)}</h1>
        </div>
        <div className={styles.actions}>
          {downloadHref && (
            <a className={styles.download} href={downloadHref} download>
              HTML로 내려받기
            </a>
          )}
          <Link className={styles.back} href="/reflection">트리로 돌아가기</Link>
        </div>
      </header>
      {/* allow-same-origin 없이 열고, 원문 응답에도 CSP sandbox가 붙어 있음 */}
      <iframe className={styles.frame} title="회고 내용" sandbox="allow-scripts allow-popups" src={`/reflection/${id}/raw`} />
    </main>
  );
}
