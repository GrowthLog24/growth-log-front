"use client";

import { useEffect, useState } from "react";
import { formatCountdown, percent } from "@/domain/balance/rules";
import { BALANCE_STAGES, isVotingOpen } from "@/domain/balance/stages";
import styles from "./balance.module.css";
import { useBalanceState, useCountdown } from "./useBalanceState";

type Choice = "A" | "B";

const VOTER_KEY = "balance-voter-id";
const PICKS_KEY = "balance-picks";

function getVoterId(): string {
  let id = localStorage.getItem(VOTER_KEY);
  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem(VOTER_KEY, id);
  }
  return id;
}

function readPicks(): Record<string, Choice> {
  try {
    return JSON.parse(localStorage.getItem(PICKS_KEY) ?? "{}") as Record<string, Choice>;
  } catch {
    return {};
  }
}

/**
 * 참가자 폰 화면 (/balance) — 지금 질문에 A/B를 누르면 바로 반영되고, 다시 누르면 표를 옮깁니다.
 */
export function BalanceVote() {
  const { state, error, clockOffset, refresh } = useBalanceState(2000);
  const { phase, remainingMs } = useCountdown(state?.stage ?? -1, state?.endsAt ?? null, clockOffset);
  const [picks, setPicks] = useState<Record<string, Choice>>({});
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => setPicks(readPicks()), []);

  const question = state?.question;
  if (!state || !question) {
    return (
      <main className={styles.phone}>
        <p className={styles.waiting}>{error ? "연결이 불안정해요. 잠시만요…" : "불러오는 중…"}</p>
      </main>
    );
  }

  const logo = (
    // eslint-disable-next-line @next/next/no-img-element
    <img className={styles.logo} src="/images/reflection/logo-wordmark-white.png" alt="GrowthLog" />
  );

  if (!state.accepting) {
    return (
      <main className={styles.phone}>
        <header className={styles.phoneHeader}>{logo}</header>
        <div className={styles.closed}>
          <p className={styles.closedTitle}>지금은 투표 시간이 아니에요</p>
          <p className={styles.closedText}>진행자가 투표를 열면 여기에 바로 질문이 떠요. 이 화면을 켜 두세요.</p>
        </div>
      </main>
    );
  }

  const key = `${state.round}_${state.index}`;
  const mine = picks[key];
  const { a, b, total } = percent(state.counts);
  const open = isVotingOpen(phase);
  const ended = phase === "finished";
  const current = state.stage >= 0 ? BALANCE_STAGES[state.stage] : undefined;
  const upcoming = BALANCE_STAGES[state.stage + 1];
  const hint =
    message ??
    (ended
      ? `토론 종료 · ${total}명 참여`
      : mine
          ? `${total}명 참여 중 · 다시 누르면 바꿀 수 있어요`
          : "하나를 골라 주세요. 결과는 큰 화면에 바로 떠요");

  async function vote(choice: Choice) {
    if (sending || !state) return;
    setSending(true);
    setMessage(null);
    try {
      const res = await fetch("/api/balance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ voterId: getVoterId(), index: state.index, choice }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setMessage(data.error ?? "투표하지 못했어요. 다시 눌러 주세요.");
      } else {
        const next = { ...readPicks(), [key]: choice };
        localStorage.setItem(PICKS_KEY, JSON.stringify(next));
        setPicks(next);
      }
      void refresh();
    } catch {
      setMessage("인터넷 연결을 확인하고 다시 눌러 주세요.");
    } finally {
      setSending(false);
    }
  }

  return (
    <main className={styles.phone}>
      <header className={styles.phoneHeader}>
        {logo}
        <span className={styles.progress}>
          Q{state.index + 1} / {state.count}
        </span>
      </header>

      <p className={`${styles.phoneTimer} ${ended ? styles.phoneTimerEnded : ""} ${phase === "running" && remainingMs <= 10_000 ? styles.phoneTimerUrgent : ""}`}>
        {phase === "ready" && "토론 시작 전 · 미리 골라도 돼요"}
        {phase === "running" && `${current?.label} ${formatCountdown(remainingMs)}`}
        {phase === "between" && `${current?.label} 끝 · 다음 ${upcoming?.label}`}
        {ended && "토론 종료 · 투표 마감"}
      </p>

      <h1 className={styles.phoneTitle}>{question.title}</h1>

      <div className={styles.choices}>
        {(["A", "B"] as const).map((c) => {
          const label = c === "A" ? question.a : question.b;
          const pct = c === "A" ? a : b;
          return (
            <button
              key={c}
              type="button"
              className={`${styles.choice} ${c === "A" ? styles.choiceA : styles.choiceB} ${mine === c ? styles.picked : ""} ${mine && mine !== c ? styles.dimmed : ""} ${open ? "" : styles.locked}`}
              onClick={() => void vote(c)}
              disabled={sending || !open}
            >
              <span className={styles.choiceLetter}>{c}</span>
              <span className={styles.choiceLabel}>{label}</span>
              {(mine || ended) && <span className={styles.choicePct}>{pct}%</span>}
            </button>
          );
        })}
      </div>

      <p className={styles.hint}>{hint}</p>
    </main>
  );
}
