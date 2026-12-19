"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { defaultOrnamentKind, type OrnamentKind } from "@/domain/retro/ornaments";
import { OrnamentShape, ornamentBaseColor, ornamentDisplayColor } from "./OrnamentShape";
import { garlandPoints, layoutOrnaments } from "./treeLayout";
import { HolidayBackdrop } from "./HolidayBackdrop";
import { usePickedRetros } from "./usePickedRetros";
import { formatKstClock, formatKstDeadline, formatRemaining } from "@/domain/retro/time";
import { isDeadlinePassed } from "@/domain/retro/admin";
import type { RetroPublicStatus } from "@/app/reflection/status";
import styles from "./retroTree.module.css";

/** 트리에 다는 회고 (이름은 넣지 않음) */
export interface TreeRetro {
  id: string;
  no: number;
  /** 트리 자리 번호 (처음 제출한 순서). 새 회고가 들어와도 바뀌지 않습니다 */
  slot: number;
  ornament: OrnamentKind | null;
  /** 올해의 키워드 3개 */
  keywords: readonly string[];
}

interface RetroTreeProps {
  retros: readonly TreeRetro[];
  /** 회고를 불러오지 못했을 때 보여 줄 메시지 */
  loadError?: string;
  /** 제출 마감 시각·제출 스위치 (어드민 설정) */
  status: RetroPublicStatus;
}

/** 새로 들어온 회고를 다시 읽는 간격 */
const REFRESH_MS = 20_000;

const STAGE_W = 1440;
const STAGE_H = 900;
const BULB_COLORS = ["#FFF3C4", "#F3DFA8", "#FFFBEF"];

/** 트리 뒤 금색 원과 위에서 매달린 오너먼트 (발표 슬라이드와 같은 장식) */
const RING = { cx: 980, cy: 470, r: 410 };
const HANGINGS = [
  { x: 44, len: 150, r: 15, color: "gold" },
  { x: 560, len: 80, r: 11, color: "red" },
  { x: 1300, len: 110, r: 14, color: "red" },
  { x: 1392, len: 190, r: 20, color: "gold" },
] as const;

const pad = (n: number) => String(n).padStart(2, "0");

/** 트리 가랜드 전구 자리 (서버/클라이언트 렌더 결과가 같도록 고정) */
function makeBulbs(): React.CSSProperties[] {
  return garlandPoints().map((p, k) => ({
    left: Number((p.x - 5).toFixed(1)),
    top: Number((p.y - 3).toFixed(1)),
    background: BULB_COLORS[k % 3],
    boxShadow: `0 0 12px 3px rgba(243, 223, 168, .55)`,
    animationDelay: `-${((k * 0.53) % 1.6).toFixed(2)}s`,
  }));
}

/**
 * 송년회 회고 트리. 회고 하나가 오너먼트 하나이고, 누르면 그 회고가 열립니다.
 * "랜덤으로 하나 뽑기"(또는 스페이스바)는 아직 안 뽑힌 회고 중에서 고릅니다.
 */
export function RetroTree({ retros, loadError, status }: RetroTreeProps) {
  const now = useNow();
  const [scale, setScale] = useState<number | null>(null);
  const [selected, setSelected] = useState<number | null>(null);
  const [highlight, setHighlight] = useState<number | null>(null);
  // 뽑았거나 열어 본 회고는 이 브라우저에 저장 → 새로고침해도 다시 뽑히지 않음
  const { picked, markPicked, clearPicked } = usePickedRetros();
  const [confirmReset, setConfirmReset] = useState(false);
  const [rolling, setRolling] = useState(false);
  const [viewing, setViewing] = useState<number | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const bulbs = useMemo(makeBulbs, []);
  const ornaments = useMemo(() => {
    // 자리·기본 모양·색은 번호(무작위)가 아니라 자리 번호(제출 순서)로 정해서, 새 회고가 들어와도 그대로입니다
    let slotCount = 0;
    for (const retro of retros) slotCount = Math.max(slotCount, retro.slot + 1);
    const pts = layoutOrnaments(slotCount);
    return retros.map((retro) => {
      const { slot } = retro;
      const kind = retro.ornament ?? defaultOrnamentKind(slot);
      const base = ornamentBaseColor(slot);
      return {
        retro,
        kind,
        base,
        display: ornamentDisplayColor(kind, base),
        point: pts[slot] ?? { x: 400, y: 600 },
        delay: `-${((slot * 0.37) % 2.4).toFixed(2)}s`,
      };
    });
  }, [retros]);

  useEffect(() => {
    const fit = () => setScale(Math.min(window.innerWidth / STAGE_W, window.innerHeight / STAGE_H));
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, []);

  useEffect(() => () => {
    if (timerRef.current) clearTimeout(timerRef.current);
  }, []);

  // 띄워 둔 트리에도 새 제출이 달리도록 주기적으로 서버에서 다시 읽습니다.
  // 뽑기·카드·회고 보기 상태는 목록 순서(번호)로 기억하므로, 아무것도 고르지 않았을 때만 읽습니다.
  const router = useRouter();
  const idle = !rolling && selected === null && viewing === null;
  useEffect(() => {
    if (!idle) return;
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") router.refresh();
    }, REFRESH_MS);
    return () => clearInterval(timer);
  }, [idle, router]);

  const openViewer = useCallback((i: number) => {
    setViewing(i);
    markPicked(retros[i].id);
    dialogRef.current?.showModal();
  }, [retros, markPicked]);

  const pickRandom = useCallback(() => {
    if (rolling) return;
    const pool: number[] = [];
    for (let i = 0; i < retros.length; i++) if (!picked.has(retros[i].id)) pool.push(i);
    if (pool.length === 0) return;
    const target = pool[Math.floor(Math.random() * pool.length)];
    const total = pool.length > 1 ? 18 : 1;
    let step = 0;
    setRolling(true);
    setSelected(null);
    const tick = () => {
      step++;
      if (step >= total) {
        setRolling(false);
        setHighlight(null);
        markPicked(retros[target].id);
        setSelected(target);
        return;
      }
      setHighlight(pool[Math.floor(Math.random() * pool.length)]);
      timerRef.current = setTimeout(tick, 60 + step * step * 1.6);
    };
    tick();
  }, [rolling, retros, picked, markPicked]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (dialogRef.current?.open) return;
      if (e.code === "Space" && !(e.target instanceof HTMLButtonElement) && !(e.target instanceof HTMLAnchorElement)) {
        e.preventDefault();
        pickRandom();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [pickRandom]);

  const active = highlight ?? selected;
  let left = 0;
  for (const retro of retros) if (!picked.has(retro.id)) left++;
  const pickedCount = retros.length - left;
  const sel = rolling ? null : selected;
  const viewingRetro = viewing != null ? retros[viewing] : null;

  return (
    <div className={styles.viewport}>
      <div
        className={styles.stage}
        style={{ transform: `translate(-50%, -50%) scale(${scale ?? 1})`, visibility: scale == null ? "hidden" : "visible" }}
      >
        <HolidayBackdrop ring={RING} hangings={HANGINGS} />

        <aside className={styles.panel}>
          <div className={styles.topRow}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className={styles.logo} src="/images/reflection/logo-wordmark-white.png" alt="GROWTH LOG" />
            <div className={styles.clock} aria-label="지금 시각">
              <span>NOW</span>
              <strong>{now != null ? formatKstClock(now) : "--:--:--"}</strong>
            </div>
          </div>
          <div className={styles.tag}>2026 그로스로그 송년회 · 12.19 SAT</div>
          <h1 className={styles.title}>2026<br /><span>회고 트리</span></h1>
          <p className={styles.lead}>올해 쓴 회고 하나가 오너먼트 하나가 돼요.<br />뽑히면 누구 회고인지 같이 맞혀 봐요.</p>
          <div className={styles.count}><strong>{retros.length}</strong><span>개의 회고가 달렸어요</span></div>
          <DeadlineBadge status={status} now={now} />
          {/* 뽑은 카드가 열려 있으면 패널이 넘치지 않게 숨깁니다 */}
          {selected === null && !rolling && <WriteLink status={status} now={now} />}
          <div className={styles.actions}>
            <button className={styles.pick} type="button" onClick={pickRandom} disabled={rolling || left === 0}>
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="4" /><circle cx="8.5" cy="8.5" r="1.2" fill="currentColor" /><circle cx="15.5" cy="15.5" r="1.2" fill="currentColor" /><circle cx="12" cy="12" r="1.2" fill="currentColor" /></svg>
              {rolling ? "고르는 중…" : left === 0 && retros.length > 0 ? "전부 뽑았어요" : "랜덤으로 하나 뽑기"}
            </button>
          </div>
          <div className={styles.remain}>
            {pickedCount > 0 && (
              <>
                <span>아직 안 뽑힌 회고 {left}개</span>
                <button
                  type="button"
                  className={styles.resetPicked}
                  onClick={() => {
                    if (!confirmReset) {
                      setConfirmReset(true);
                      setTimeout(() => setConfirmReset(false), 3000);
                      return;
                    }
                    setConfirmReset(false);
                    clearPicked();
                  }}
                >
                  {confirmReset ? "한 번 더 누르면 지워요" : "뽑은 기록 지우기"}
                </button>
              </>
            )}
          </div>

          <div className={styles.bottom}>
            {sel != null ? (
              <div className={styles.card}>
                <div className={styles.cardMeta}>
                  <span className={styles.cardDot} style={{ background: ornaments[sel].display }} />
                  <span>누구의 회고일까요?</span>
                </div>
                <div className={styles.cardTitle}>회고 No.{pad(retros[sel].no)}</div>
                <KeywordChips keywords={retros[sel].keywords} />
                <div className={styles.cardActions}>
                  <button type="button" className={styles.btnDark} onClick={() => openViewer(sel)}>회고 열어보기</button>
                  <button type="button" className={styles.btnLine} onClick={() => setSelected(null)}>닫기</button>
                </div>
              </div>
            ) : (
              <p className={styles.hint}>
                {loadError ??
                  (retros.length === 0
                    ? "아직 달린 회고가 없어요. 첫 번째 오너먼트를 달아 주세요!"
                    : "오너먼트를 누르면 그 회고가 열려요.\n스페이스바로 랜덤 뽑기도 할 수 있어요.")}
              </p>
            )}
          </div>
        </aside>

        <div className={styles.tree}>
          <TreeArt />
          <div aria-hidden="true">
            {bulbs.map((style, k) => <span key={k} className={styles.bulb} style={style} />)}
          </div>
          {ornaments.map((o, i) => {
            const classNames = [styles.orn];
            if (retros.length > 40) classNames.push(styles.small);
            if (i === active) classNames.push(styles.active);
            else if (active != null) classNames.push(styles.dim);
            if (picked.has(o.retro.id)) classNames.push(styles.picked);
            return (
              <button
                key={o.retro.id}
                type="button"
                className={classNames.join(" ")}
                style={{ left: o.point.x - 26, top: o.point.y - 20, animationDelay: o.delay }}
                aria-label={`회고 No.${pad(o.retro.no)} 보기`}
                onClick={() => {
                  if (rolling) return;
                  setSelected(i);
                  openViewer(i);
                }}
              >
                <span className={styles.string} aria-hidden="true" />
                <span className={styles.cap} aria-hidden="true" />
                <span className={styles.body}><OrnamentShape kind={o.kind} color={o.base} /></span>
              </button>
            );
          })}
        </div>

        <div className={styles.footer}>GROWTH LOG 6기 · Learn · Connect · Build</div>
      </div>

      <dialog
        ref={dialogRef}
        className={styles.viewer}
        aria-labelledby="retro-viewer-title"
        onClose={() => setViewing(null)}
        onClick={(e) => {
          if (e.target === e.currentTarget) dialogRef.current?.close();
        }}
      >
        {viewingRetro && (
          <>
            <header className={styles.viewerHeader}>
              <div>
                <span className={styles.viewerMeta}>누구의 회고일까요?</span>
                <h2 id="retro-viewer-title" className={styles.viewerTitle}>회고 No.{pad(viewingRetro.no)}</h2>
                <KeywordChips keywords={viewingRetro.keywords} />
              </div>
              <div className={styles.cardActions}>
                <a className={styles.btnLine} href={`/reflection/${viewingRetro.id}`} target="_blank" rel="noopener">새 창</a>
                <button type="button" className={styles.btnDark} onClick={() => dialogRef.current?.close()}>닫기</button>
              </div>
            </header>
            <iframe
              className={styles.viewerFrame}
              title="회고 내용"
              src={`/reflection/${viewingRetro.id}/raw`}
              sandbox="allow-scripts allow-popups"
              referrerPolicy="no-referrer"
            />
          </>
        )}
      </dialog>
    </div>
  );
}

/** 키워드 3개를 #태그 모양으로 보여 줌 */
function KeywordChips({ keywords }: { keywords: readonly string[] }) {
  if (keywords.length === 0) return null;
  return (
    <ul className={styles.keywords} aria-label="올해의 키워드">
      {keywords.map((keyword, i) => <li key={i}>#{keyword}</li>)}
    </ul>
  );
}

/** 트리·별·선물상자 그림 */
function TreeArt() {
  return (
    <svg className={styles.treeArt} width="800" height="880" viewBox="0 0 800 880" aria-hidden="true">
      <rect x="370" y="720" width="60" height="85" rx="10" fill="#5A3E2B" />
      <g strokeLinejoin="round" strokeWidth="36">
        <path d="M400 430 L760 730 Q400 790 40 730 Z" fill="#2A6E43" stroke="#2A6E43" />
        <path d="M400 290 L700 570 Q400 625 100 570 Z" fill="#327D4C" stroke="#327D4C" />
        <path d="M400 165 L630 410 Q400 458 170 410 Z" fill="#3B8C56" stroke="#3B8C56" />
        <path d="M400 80 L550 265 Q400 302 250 265 Z" fill="#46A062" stroke="#46A062" />
      </g>
      <g fill="none" stroke="#E3C27A" strokeOpacity=".7" strokeWidth="2" strokeLinecap="round">
        <path d="M318 205 Q400 245 486 190" />
        <path d="M255 325 Q390 385 548 318" />
        <path d="M212 470 Q400 530 588 462" />
        <path d="M160 640 Q400 705 640 632" />
      </g>
      <g>
        <rect x="262" y="752" width="78" height="62" rx="10" fill="#B23A48" />
        <rect x="293" y="752" width="16" height="62" fill="#E3C27A" />
        <path d="M301 752 Q282 726 272 742 Q280 756 301 752 Q320 726 330 742 Q322 756 301 752 Z" fill="#E3C27A" />
        <rect x="462" y="768" width="62" height="48" rx="9" fill="#E3C27A" />
        <rect x="486" y="768" width="14" height="48" fill="#1F4A30" />
        <path d="M493 768 Q478 748 470 760 Q477 772 493 768 Q508 748 516 760 Q509 772 493 768 Z" fill="#1F4A30" />
        <rect x="534" y="790" width="40" height="32" rx="7" fill="#FFFBEF" />
        <rect x="550" y="790" width="9" height="32" fill="#B23A48" />
      </g>
      <defs>
        <radialGradient id="retro-star-glow">
          <stop offset="0" stopColor="#F3DFA8" stopOpacity=".45" />
          <stop offset="1" stopColor="#F3DFA8" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx="400" cy="66" r="90" fill="url(#retro-star-glow)" />
      <g className={styles.star}>
        <path d="M400 12 L417 48 L456 53 L427 80 L435 119 L400 99 L365 119 L373 80 L344 53 L383 48 Z" fill="#E3C27A" stroke="#E3C27A" strokeWidth="3" strokeLinejoin="round" />
        {/* 가운데에서 꼭짓점으로 밝은 면을 깔아 입체감 (얼굴 없이) */}
        <path d="M400 12 L400 72 L344 53 L383 48 Z M400 72 L456 53 L427 80 Z M400 72 L400 99 L365 119 L373 80 Z" fill="#F3DFA8" opacity=".55" />
      </g>
    </svg>
  );
}

/** 1초마다 알리는 시계 구독 */
function subscribeClock(onTick: () => void): () => void {
  const id = setInterval(onTick, 1000);
  return () => clearInterval(id);
}
/** 같은 초 안에서는 같은 값을 돌려줘야 해서 초 단위로 자름 */
const clockSnapshot = () => Math.floor(Date.now() / 1000) * 1000;
const serverClockSnapshot = () => null;

/** 1초마다 바뀌는 현재 시각 (서버 렌더에서는 null) */
function useNow(): number | null {
  return useSyncExternalStore(subscribeClock, clockSnapshot, serverClockSnapshot);
}

/**
 * 회고 작성 주소 (마감 안내 아래). 제출을 받는 동안만 보여 줍니다.
 * 주소는 브라우저에서 읽으므로 시계가 돌기 시작한 뒤(브라우저)에만 그립니다.
 */
function WriteLink({ status, now }: { status: RetroPublicStatus; now: number | null }) {
  if (now == null || !status.accepting || isDeadlinePassed(status.deadline, now)) return null;
  const url = `${window.location.host.replace(/^admin\./, "")}/reflection/write`;
  return (
    <a className={styles.writeLink} href="/reflection/write" target="_blank" rel="noreferrer">
      <span className={styles.writeLinkLabel}>회고 쓰러 가기</span>
      <strong>{url}</strong>
    </a>
  );
}

/** 회고 제출 마감 안내 (마감 시각 · 남은 시간 · 마감됨) */
function DeadlineBadge({ status, now }: { status: RetroPublicStatus; now: number | null }) {
  const closed = !status.accepting || (now != null && isDeadlinePassed(status.deadline, now));
  if (closed) {
    return <div className={`${styles.deadline} ${styles.deadlineClosed}`}>회고 제출이 마감됐어요</div>;
  }
  if (!status.deadline) {
    return <div className={styles.deadline}>회고 받는 중</div>;
  }
  const remaining = now != null ? new Date(status.deadline).getTime() - now : null;
  return (
    <div className={styles.deadline}>
      <span>회고 마감 <b>{formatKstDeadline(status.deadline)}</b></span>
      {remaining != null && <span className={styles.remaining}>{formatRemaining(remaining)} 남음</span>}
    </div>
  );
}
