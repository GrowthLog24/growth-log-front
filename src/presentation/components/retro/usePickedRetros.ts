"use client";

import { useCallback, useMemo, useSyncExternalStore } from "react";

/**
 * 트리에서 이미 뽑았거나 열어 본 회고 기록 (이 브라우저의 localStorage)
 *
 * 행사 중 새로고침하거나 노트북을 다시 연결해도 같은 회고가 또 뽑히지 않게 회고 ID를 저장합니다.
 * 회고 번호가 아니라 ID로 저장하므로, 행사 중 회고가 새로 달려 번호가 바뀌어도 기록이 맞습니다.
 */

const STORAGE_KEY = "growthlog-retro-2026-picked";
const CHANGE_EVENT = "growthlog-retro-picked-change";

function subscribe(onChange: () => void): () => void {
  window.addEventListener("storage", onChange);
  window.addEventListener(CHANGE_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(CHANGE_EVENT, onChange);
  };
}

function readRaw(): string {
  try {
    return localStorage.getItem(STORAGE_KEY) ?? "";
  } catch {
    return "";
  }
}

const serverSnapshot = () => "";

/** 저장된 값을 ID 목록으로 읽습니다. 깨졌으면 빈 목록. */
function parseIds(raw: string): string[] {
  if (!raw) return [];
  try {
    const value: unknown = JSON.parse(raw);
    return Array.isArray(value) ? value.filter((id): id is string => typeof id === "string") : [];
  } catch {
    return [];
  }
}

function writeIds(ids: readonly string[]) {
  try {
    if (ids.length === 0) localStorage.removeItem(STORAGE_KEY);
    else localStorage.setItem(STORAGE_KEY, JSON.stringify(ids));
  } catch {
    // 저장 공간을 못 쓰면 이번 화면에서만 기억하지 못함
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

/**
 * 뽑은 회고 기록을 읽고 고칩니다.
 *
 * @returns {{ picked: ReadonlySet<string>; markPicked: (id: string) => void; clearPicked: () => void }}
 *   picked: 뽑은 회고 ID, markPicked: 기록에 추가, clearPicked: 기록 전체 지우기
 */
export function usePickedRetros() {
  const raw = useSyncExternalStore(subscribe, readRaw, serverSnapshot);
  const picked = useMemo<ReadonlySet<string>>(() => new Set(parseIds(raw)), [raw]);

  const markPicked = useCallback((id: string) => {
    const ids = parseIds(readRaw());
    if (!ids.includes(id)) writeIds([...ids, id]);
  }, []);

  const clearPicked = useCallback(() => writeIds([]), []);

  return { picked, markPicked, clearPicked };
}
