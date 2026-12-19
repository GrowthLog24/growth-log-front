"use client";

import { useCallback, useEffect, useState } from "react";
import { formatCountdown, percent, type BalanceHostAction } from "@/domain/balance/rules";
import { BALANCE_EXTEND_SEC, BALANCE_STAGES } from "@/domain/balance/stages";
import { HolidayBackdrop } from "@/presentation/components/retro/HolidayBackdrop";
import styles from "./balance.module.css";
import { useBalanceState, useCountdown, type BalanceState } from "./useBalanceState";

type Action = BalanceHostAction;

/** 이 시간 아래로 남으면 타이머를 빨갛게 (ms) */
const URGENT_MS = 10_000;

const CODE_KEY = "balance-host-code";

/** 화면 양 끝에만 매달린 오너먼트 (위쪽 안내 글자와 겹치지 않게) */
const HANGINGS = [
  { x: 24, len: 190, r: 16, color: "gold" },
  { x: 1416, len: 210, r: 18, color: "gold" },
] as const;

function readSavedCode(): string {
  try {
    return sessionStorage.getItem(CODE_KEY) ?? "";
  } catch {
    return "";
  }
}

/**
 * 발표 화면 (/balance/screen) — 질문과 실시간 득표 막대를 크게 보여 줍니다.
 * 진행자는 아래 버튼이나 ← → 키로 질문을 넘깁니다 (진행자 코드 필요, 처음 한 번만 입력).
 */
export function BalanceScreen() {
  const { state, error, clockOffset, apply } = useBalanceState(1000);
  const { phase, remainingMs } = useCountdown(state?.stage ?? -1, state?.endsAt ?? null, clockOffset);
  const [code, setCode] = useState("");
  const [codeDraft, setCodeDraft] = useState("");
  const [askCode, setAskCode] = useState(false);
  const [hostError, setHostError] = useState<string | null>(null);

  const control = useCallback(
    async (action: Action) => {
      // 새로고침해도 이 탭에서 한 번 넣은 코드는 기억합니다
      const hostCode = code || readSavedCode();
      if (!hostCode) {
        setAskCode(true);
        return;
      }
      if (action === "reset" && !window.confirm("모든 질문의 표를 비우고 1번으로 돌아갈까요?")) return;
      setHostError(null);
      try {
        const res = await fetch("/api/balance/host", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ code: hostCode, action }),
        });
        const data = (await res.json().catch(() => ({}))) as BalanceState & { error?: string };
        if (!res.ok) {
          setHostError(data.error ?? "바꾸지 못했어요.");
          if (res.status === 403) {
            sessionStorage.removeItem(CODE_KEY);
            setCode("");
            setAskCode(true);
          }
          return;
        }
        apply(data);
      } catch {
        setHostError("인터넷 연결을 확인해 주세요.");
      }
    },
    [code, apply],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement) return;
      if (e.key === "ArrowRight" || e.key === "PageDown") void control("next");
      if (e.key === "ArrowLeft" || e.key === "PageUp") void control("prev");
      // 진행 중에는 서버가 무시하므로, 실수로 눌러도 단계를 건너뛰지 않습니다
      if (e.code === "Space") {
        e.preventDefault();
        void control("start");
      }
      if (e.key === "+" || e.key === "=") void control("extend");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [control]);

  const question = state?.question;
  if (!state || !question) {
    return (
      <main className={styles.screen}>
        <div className={styles.backdrop}>
          <HolidayBackdrop cover hangings={HANGINGS} />
        </div>
        <p className={styles.waiting}>{error ? "연결이 불안정해요. 잠시만요…" : "불러오는 중…"}</p>
      </main>
    );
  }

  // 질문을 받은 뒤(브라우저)에만 그리므로 서버 렌더와 어긋나지 않습니다
  const joinUrl = `${window.location.host}/balance`;
  const { a, b, total } = percent(state.counts);
  const leader = total === 0 ? null : state.counts.A === state.counts.B ? null : state.counts.A > state.counts.B ? "A" : "B";
  const finished = phase === "finished";
  const sideClass = (side: "A" | "B") => {
    if (leader === null) return "";
    if (leader === side) return finished ? styles.winner : styles.leading;
    return finished ? styles.loser : "";
  };
  const current = state.stage >= 0 ? BALANCE_STAGES[state.stage] : undefined;
  const upcoming = BALANCE_STAGES[state.stage + 1];
  const secOf = (i: number) => state.stageSecs[i] ?? BALANCE_STAGES[i].defaultSec;
  const stageMs = Math.max(secOf(Math.max(state.stage, 0)) * 1000, remainingMs);
  const urgent = phase === "running" && remainingMs <= URGENT_MS;
  const teamClass =
    phase === "running" && current?.team === "A" ? styles.timerTeamA : phase === "running" && current?.team === "B" ? styles.timerTeamB : "";

  return (
    <main className={styles.screen}>
      <div className={styles.backdrop}>
        <HolidayBackdrop cover hangings={HANGINGS} />
      </div>
      <header className={styles.screenHeader}>
        <span className={styles.badge}>개발 밸런스게임</span>
        <span className={styles.join}>
          <b>{joinUrl}</b> 에서 투표
        </span>
        <span className={styles.progress}>
          Q{state.index + 1} / {state.count}
        </span>
      </header>

      <h1 className={styles.screenTitle}>{question.title}</h1>

      <ol className={styles.stages} aria-label="토론 단계">
        {BALANCE_STAGES.map((stage, i) => {
          const done = i < state.stage || (i === state.stage && phase !== "running");
          const active = i === state.stage && phase === "running";
          return (
            <li
              key={stage.label}
              className={`${styles.stage} ${done ? styles.stageDone : ""} ${active ? styles.stageNow : ""} ${!active && i === state.stage + 1 && !finished ? styles.stageNext : ""}`}
            >
              {done ? "✓ " : ""}
              {stage.label} <span className={styles.stageSec}>{formatCountdown(secOf(i) * 1000)}</span>
            </li>
          );
        })}
      </ol>

      <div className={`${styles.timer} ${teamClass} ${urgent ? styles.timerUrgent : ""} ${finished ? styles.timerEnded : ""}`} role="timer" aria-live="off">
        {phase === "ready" && (
          <>
            <span className={styles.timerLabel}>곧 시작</span>
            <span className={styles.timerValueSmall}>{upcoming?.label}</span>
            <span className={styles.timerHint}>투표는 지금부터 할 수 있어요 · 토론 중에도 바꿀 수 있어요</span>
          </>
        )}
        {phase === "running" && (
          <>
            <span className={styles.timerLabel}>{current?.label}</span>
            <span className={styles.timerValue}>{formatCountdown(remainingMs)}</span>
            <span className={styles.timerTrack}>
              <span className={styles.timerFill} style={{ width: `${(remainingMs / stageMs) * 100}%` }} />
            </span>
          </>
        )}
        {phase === "between" && (
          <>
            <span className={styles.timerLabel}>{current?.label} 끝</span>
            <span className={styles.timerValueSmall}>다음 · {upcoming?.label}</span>
          </>
        )}
        {finished && (
          <>
            <span className={styles.timerValueSmall}>토론 종료 · 투표 마감</span>
            <span className={styles.timerHint}>
              {leader === null ? "동점이에요!" : `${leader} 승리 · ${leader === "A" ? question.a : question.b}`}
            </span>
          </>
        )}
      </div>

      <section className={styles.versus}>
        <div className={`${styles.side} ${styles.sideA} ${sideClass("A")}`}>
          <span className={styles.sideLetter}>A</span>
          <p className={styles.sideLabel}>{question.a}</p>
          <p className={styles.sidePct}>{a}%</p>
          <p className={styles.sideCount}>{state.counts.A}표</p>
        </div>
        <span className={styles.vs}>VS</span>
        <div className={`${styles.side} ${styles.sideB} ${sideClass("B")}`}>
          <span className={styles.sideLetter}>B</span>
          <p className={styles.sideLabel}>{question.b}</p>
          <p className={styles.sidePct}>{b}%</p>
          <p className={styles.sideCount}>{state.counts.B}표</p>
        </div>
      </section>

      <div className={styles.bar} aria-label={`A ${a}%, B ${b}%`}>
        <div className={styles.barA} style={{ width: `${a}%` }} />
        <div className={styles.barB} style={{ width: `${b}%` }} />
      </div>
      <p className={styles.total}>
        {!state.accepting && <span className={styles.closedBadge}>투표 마감</span>}
        {total}명 참여
      </p>

      <footer className={styles.hostBar}>
        {askCode ? (
          <form
            className={styles.codeForm}
            onSubmit={(e) => {
              e.preventDefault();
              sessionStorage.setItem(CODE_KEY, codeDraft);
              setCode(codeDraft);
              setAskCode(false);
            }}
          >
            <input
              className={styles.codeInput}
              type="password"
              placeholder="진행자 코드"
              value={codeDraft}
              onChange={(e) => setCodeDraft(e.target.value)}
              autoFocus
            />
            <button type="submit" className={styles.hostBtn}>
              확인
            </button>
          </form>
        ) : (
          <>
            {phase !== "running" && upcoming && (
              <button type="button" className={styles.hostBtn} onClick={() => void control("start")}>
                ▶ {upcoming.label} 시작 (Space)
              </button>
            )}
            {state.stage >= 0 && (
              <button type="button" className={styles.hostBtn} onClick={() => void control("extend")}>
                +{BALANCE_EXTEND_SEC}초
              </button>
            )}
            {phase === "running" && (
              <button type="button" className={`${styles.hostBtn} ${styles.hostBtnGhost}`} onClick={() => void control("stop")}>
                이 단계 끝내기
              </button>
            )}
            <button type="button" className={styles.hostBtn} onClick={() => void control("prev")} disabled={state.index === 0}>
              ← 이전
            </button>
            <button
              type="button"
              className={styles.hostBtn}
              onClick={() => void control("next")}
              disabled={state.index >= state.count - 1}
            >
              다음 →
            </button>
            <button type="button" className={`${styles.hostBtn} ${styles.hostBtnGhost}`} onClick={() => void control("reset")}>
              전체 초기화
            </button>
          </>
        )}
        {hostError && <span className={styles.hostError}>{hostError}</span>}
      </footer>
    </main>
  );
}
