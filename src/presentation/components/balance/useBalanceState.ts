"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { balancePhase, type BalancePhase } from "@/domain/balance/stages";
import type { BalancePublicState } from "@/domain/balance/types";

/** /api/balance 응답 */
export type BalanceState = BalancePublicState;

/**
 * /api/balance를 주기적으로 읽어 오는 훅. 탭이 안 보일 때는 쉬고, 다시 보이면 바로 읽습니다.
 *
 * @param {number} intervalMs - 폴링 간격
 * @returns {{ state: BalanceState | null; error: boolean; clockOffset: number; refresh: () => void; apply: (s: BalanceState) => void }}
 *   clockOffset: 서버 시각 - 기기 시각 (ms). 남은 시간을 서버 기준으로 맞출 때 씁니다
 */
export function useBalanceState(intervalMs: number) {
  const [state, setState] = useState<BalanceState | null>(null);
  const [clockOffset, setClockOffset] = useState(0);
  const [error, setError] = useState(false);
  const inFlight = useRef(false);

  /** 서버 응답을 반영합니다 (폴링·진행자 조작 응답 모두) */
  const apply = useCallback((next: BalanceState) => {
    setState(next);
    if (typeof next.serverNow === "number") setClockOffset(next.serverNow - Date.now());
  }, []);

  const refresh = useCallback(async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    try {
      const res = await fetch("/api/balance", { cache: "no-store" });
      if (!res.ok) throw new Error(String(res.status));
      apply((await res.json()) as BalanceState);
      setError(false);
    } catch {
      setError(true);
    } finally {
      inFlight.current = false;
    }
  }, [apply]);

  useEffect(() => {
    void refresh();
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") void refresh();
    }, intervalMs);
    const onVisible = () => {
      if (document.visibilityState === "visible") void refresh();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [intervalMs, refresh]);

  return { state, error, clockOffset, refresh, apply };
}

/**
 * 토론 단계와 남은 시간을 0.2초마다 다시 계산합니다. 시간은 서버 시각 기준입니다.
 *
 * @param {number} stage - 마지막으로 시작한 단계 (시작 전이면 -1)
 * @param {number | null} endsAt - 그 단계가 끝나는 시각 (epoch ms, 시작 전이면 null)
 * @param {number} clockOffset - 서버 시각 - 기기 시각 (ms)
 * @returns {{ phase: BalancePhase; remainingMs: number }} 진행 단계와 지금 단계의 남은 시간 (진행 중이 아니면 0)
 */
export function useCountdown(stage: number, endsAt: number | null, clockOffset: number): { phase: BalancePhase; remainingMs: number } {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (endsAt === null) return;
    const tick = () => setNow(Date.now());
    const timer = setInterval(tick, 200);
    const first = setTimeout(tick, 0);
    return () => {
      clearInterval(timer);
      clearTimeout(first);
    };
  }, [endsAt]);
  const serverNow = now + clockOffset;
  const phase = balancePhase({ stage, endsAt }, serverNow);
  return { phase, remainingMs: phase === "running" && endsAt !== null ? Math.max(0, endsAt - serverNow) : 0 };
}
