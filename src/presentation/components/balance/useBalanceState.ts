"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { BalancePublicState } from "@/domain/balance/types";

/** /api/balance 응답 */
export type BalanceState = BalancePublicState;

/**
 * /api/balance를 주기적으로 읽어 오는 훅. 탭이 안 보일 때는 쉬고, 다시 보이면 바로 읽습니다.
 *
 * @param {number} intervalMs - 폴링 간격
 * @returns {{ state: BalanceState | null; error: boolean; refresh: () => void; setState: (s: BalanceState) => void }}
 */
export function useBalanceState(intervalMs: number) {
  const [state, setState] = useState<BalanceState | null>(null);
  const [error, setError] = useState(false);
  const inFlight = useRef(false);

  const refresh = useCallback(async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    try {
      const res = await fetch("/api/balance", { cache: "no-store" });
      if (!res.ok) throw new Error(String(res.status));
      setState((await res.json()) as BalanceState);
      setError(false);
    } catch {
      setError(true);
    } finally {
      inFlight.current = false;
    }
  }, []);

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

  return { state, error, refresh, setState };
}
