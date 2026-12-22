import { runKnouStep } from "./knou-page.js";

/**
 * 방송대 탭을 다루는 공통 도우미 (시험 화면 `spike.js`와 백그라운드 `background.js`가 함께 씀)
 *
 * 페이지 안에서 하는 일은 `knou-page.js`의 `runKnouStep`이 맡고,
 * 여기서는 탭 열기·로딩 기다리기·페이지 이동 따라가기·멈춤 방지만 합니다.
 */

export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * 방송대(`knou.ac.kr` 및 하위 도메인) HTTPS 주소인지 확인합니다.
 *
 * @param {unknown} value - 검사할 값
 * @returns {boolean} 방송대 HTTPS 주소면 true
 */
export function isKnouUrl(value) {
  if (typeof value !== "string") return false;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && (url.hostname === "knou.ac.kr" || url.hostname.endsWith(".knou.ac.kr"));
  } catch {
    return false;
  }
}

/**
 * 탭 로딩이 끝날 때까지 기다립니다.
 *
 * @param {number} tabId - 기다릴 탭
 * @param {number} [timeoutMs=30000] - 최대 대기 시간
 * @returns {Promise<void>}
 */
export function waitForTabComplete(tabId, timeoutMs = 30000) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      chrome.tabs.onUpdated.removeListener(listener);
      reject(new Error(`탭 로딩이 ${timeoutMs / 1000}초 안에 끝나지 않았습니다.`));
    }, timeoutMs);
    const listener = (updatedId, info) => {
      if (updatedId !== tabId || info.status !== "complete") return;
      clearTimeout(timer);
      chrome.tabs.onUpdated.removeListener(listener);
      resolve();
    };
    chrome.tabs.onUpdated.addListener(listener);
    chrome.tabs
      .get(tabId)
      .then((tab) => {
        if (tab.status === "complete") listener(tabId, { status: "complete" });
      })
      .catch((error) => {
        clearTimeout(timer);
        chrome.tabs.onUpdated.removeListener(listener);
        reject(error);
      });
  });
}

/** 정해진 시간 안에 끝나지 않으면 오류로 바꿉니다. 페이지가 멈춰도 호출한 쪽은 멈추지 않게 합니다. */
function withTimeout(promise, ms, message) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(message)), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

/**
 * 페이지가 바뀌는 중이라 스크립트를 넣은 문서가 사라졌을 때 나는 오류인지 확인합니다.
 *
 * @param {unknown} error - 잡은 오류
 * @returns {boolean} 문서가 사라져서 난 오류면 true
 */
export function isFrameGoneError(error) {
  return /Frame with ID \d+ was removed|No frame with id|frame was removed|document was unloaded|No tab with id/i.test(
    String(error?.message ?? error),
  );
}

// fillForm 내부 대기(30초)보다 넉넉하게 둡니다.
const STEP_TIMEOUT_MS = 45000;

/**
 * 방송대 탭 하나를 다루는 실행기를 만듭니다.
 *
 * @param {(line: string) => void} log - 진단 로그를 받을 함수
 * @returns 단계 실행·글쓰기 화면 열기 함수 묶음
 */
export function createKnouRunner(log) {
  /** 방송대 탭의 페이지 컨텍스트에서 단계를 실행하고 진단 로그를 남깁니다. */
  async function runStep(tabId, step, payload = {}) {
    const [injection] = await withTimeout(
      chrome.scripting.executeScript({
        target: { tabId },
        world: "MAIN",
        func: runKnouStep,
        args: [step, payload],
      }),
      STEP_TIMEOUT_MS,
      `${step} 단계가 ${STEP_TIMEOUT_MS / 1000}초 동안 응답이 없습니다. 방송대 탭에 브라우저 확인 창(회색 창)이 떠 있으면 페이지가 멈춥니다.`,
    );
    const output = injection?.result;
    if (!output) throw new Error(`${step} 단계 결과를 받지 못했습니다.`);
    for (const line of output.log) log(`  · ${line}`);
    log(`${output.ok ? "✅" : "❌"} ${output.message}${output.code ? ` [${output.code}]` : ""}`);
    return output;
  }

  /** 실행 중에 페이지가 다시 로드되면, 로딩이 끝난 뒤 같은 단계를 다시 실행합니다 (최대 3번). */
  async function runStepWithReload(tabId, step, payload) {
    for (let attempt = 0; ; attempt += 1) {
      try {
        return await runStep(tabId, step, payload);
      } catch (error) {
        if (!isFrameGoneError(error) || attempt >= 3) throw error;
        log("  · 실행 중에 페이지가 다시 로드됨 → 로딩이 끝나면 다시 시도");
        await sleep(500);
        await waitForTabComplete(tabId, 15000).catch(() => undefined);
      }
    }
  }

  /** 접근성 안내 레이어가 있으면 YES를 누릅니다. 페이지가 바뀌는 중이면 조용히 넘어갑니다. */
  async function acceptNoticeQuietly(tabId) {
    try {
      const [injection] = await withTimeout(
        chrome.scripting.executeScript({
          target: { tabId },
          world: "MAIN",
          func: runKnouStep,
          args: ["acceptNotice", {}],
        }),
        5000,
        "응답 없음",
      );
      return injection?.result ?? null;
    } catch (error) {
      if (isFrameGoneError(error)) return null;
      if (/응답 없음/.test(error.message)) {
        return { ok: false, log: [], message: "방송대 탭이 응답하지 않음 (브라우저 확인 창이 떠 있을 수 있음)" };
      }
      throw error;
    }
  }

  /**
   * 탭에서 페이지 이동이 시작되는지, 그 탭이 새 탭(팝업)을 여는지 지켜봅니다.
   * 방송대 버튼은 서버 응답을 기다렸다가 이동하는 경우가 있어서, 고정 시간 대신 실제 이동 신호를 봅니다.
   */
  function watchNavigation(tabId) {
    const state = { navigated: false, openedTabId: null };
    const onUpdated = (updatedId, info) => {
      if (updatedId === tabId && (info.status === "loading" || info.url)) state.navigated = true;
    };
    const onCreated = (tab) => {
      if (tab.openerTabId === tabId) state.openedTabId = tab.id;
    };
    chrome.tabs.onUpdated.addListener(onUpdated);
    chrome.tabs.onCreated.addListener(onCreated);
    state.stop = () => {
      chrome.tabs.onUpdated.removeListener(onUpdated);
      chrome.tabs.onCreated.removeListener(onCreated);
    };
    return state;
  }

  /**
   * 글쓰기 버튼을 누른 뒤 열리는 화면을 찾습니다.
   *
   * @param {number} tabId - 게시판 목록 탭
   * @returns {Promise<{ tabId: number } | { error: object }>} 글쓰기 화면 탭, 또는 실패한 단계 결과
   */
  async function clickWriteAndFollow(tabId) {
    const watch = watchNavigation(tabId);
    try {
      try {
        const clicked = await runStep(tabId, "clickWrite");
        if (!clicked.ok) return { error: clicked };
      } catch (error) {
        // 클릭 직후 바로 이동하면 클릭 단계 문서가 사라지며 이 오류가 납니다. 이동이 시작된 것이므로 계속 진행합니다.
        if (!isFrameGoneError(error)) throw error;
        log("  · 글쓰기 버튼 클릭 후 바로 페이지가 바뀜");
      }
      // 페이지 이동이나 새 탭이 시작될 때까지 최대 10초 기다립니다.
      // 그 사이 접근성 안내 레이어가 뜨면 YES를 눌러야 이동이 진행되므로 0.5초마다 확인합니다.
      const deadline = Date.now() + 10000;
      let lastStatus = "";
      while (!watch.navigated && watch.openedTabId === null && Date.now() < deadline) {
        await sleep(500);
        if (watch.navigated || watch.openedTabId !== null) break;
        const output = await acceptNoticeQuietly(tabId);
        if (!output) continue;
        for (const line of output.log) log(`  · ${line}`);
        if (!output.ok && output.message !== lastStatus) log(`  · 대기 중 화면 상태: ${output.message}`);
        lastStatus = output.message;
      }
    } finally {
      watch.stop();
    }

    if (watch.openedTabId !== null) {
      log("  · 글쓰기 화면이 새 탭으로 열림");
    } else if (watch.navigated) {
      log("  · 글쓰기 화면이 같은 탭에서 열림 (페이지 이동)");
    } else {
      log("  · 10초 동안 페이지 이동이 없어, 같은 화면에 글쓰기 폼이 열린 것으로 보고 진행");
    }
    const targetId = watch.openedTabId ?? tabId;
    // 글쓰기 화면은 편집기 파일이 많아 로딩 완료가 늦을 수 있습니다. 15초가 지나면 그냥 진행하고, fillForm이 폼을 직접 기다립니다.
    await waitForTabComplete(targetId, 15000).catch(() => log("  · 로딩 완료 신호가 늦어 먼저 진행"));
    return { tabId: targetId };
  }

  return { runStep, runStepWithReload, clickWriteAndFollow, watchNavigation };
}
