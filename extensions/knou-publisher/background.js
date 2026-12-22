import { createKnouRunner, isFrameGoneError, isKnouUrl, sleep, waitForTabComplete } from "./knou-runner.js";

/**
 * 방송대 게시 도우미 백그라운드 (서비스 워커)
 *
 * 어드민(허용된 주소)에서 작업을 받아 게시판을 하나씩 처리합니다.
 *  - 1페이지 확인: 게시판 목록 1페이지에 그로스로그 글이 있는지 보고 탭을 닫습니다.
 *  - 게시, 자동 등록 켬: 글쓰기 → 채우기 → 등록 → 목록에서 게시글 주소 찾기
 *  - 게시, 자동 등록 끔: 글쓰기 → 채우기 까지. 사람이 방송대 탭에서 등록하면 그걸 알아채서 주소를 찾습니다.
 *
 * 작업과 결과는 chrome.storage.local에 남겨 두어, 어드민 탭을 닫았다가 다시 열어도 결과를 받아 갈 수 있습니다.
 * Firestore 기록은 어드민이 로그인 권한으로 합니다. 이 확장에는 키나 토큰을 두지 않습니다.
 */

const STORAGE_KEY = "knouJobs";
const MAX_JOBS = 5;
const MAX_BOARDS = 100;
const MAX_HTML_LENGTH = 200_000;
const MAX_LOG_LINES = 80;

/** 운영·dev 배포 주소 (manifest의 externally_connectable과 같게 유지) */
const ALLOWED_HTTPS_HOSTS = [
  "www.growthlog.org",
  "growthlog.org",
  // Vercel dev 브랜치 배포 주소
  "growth-log-front-git-dev-growthlog-2105s-projects.vercel.app",
];

/** 메시지를 받을 어드민 주소. localhost·127.0.0.1은 포트와 상관없이 허용합니다. */
function isAllowedOrigin(origin) {
  try {
    const url = new URL(origin);
    if (url.protocol === "https:" && ALLOWED_HTTPS_HOSTS.includes(url.hostname)) return true;
    return url.protocol === "http:" && (url.hostname === "localhost" || url.hostname === "127.0.0.1");
  } catch {
    return false;
  }
}

// ── 작업 저장소 ──────────────────────────────────────────────────
// 서비스 워커 안에서는 이 배열 하나를 고쳐 쓰고, 바뀔 때마다 통째로 저장합니다.
let jobs = [];
const ready = chrome.storage.local.get(STORAGE_KEY).then((stored) => {
  jobs = Array.isArray(stored[STORAGE_KEY]) ? stored[STORAGE_KEY] : [];
});

async function persist() {
  jobs = jobs.slice(-MAX_JOBS);
  await chrome.storage.local.set({ [STORAGE_KEY]: jobs });
}

const findJob = (jobId) => jobs.find((job) => job.id === jobId) ?? null;
const latestJob = () => jobs.at(-1) ?? null;
const isActive = (job) => job.status === "running";

/** 어드민에 보낼 모양 (본문 HTML은 빼고 보냅니다) */
function publicJob(job) {
  if (!job) return null;
  const rest = { ...job };
  delete rest.html;
  return rest;
}

function updateBoard(board, patch) {
  Object.assign(board, patch, { updatedAt: new Date().toISOString() });
}

// ── 서비스 워커가 작업 중에 잠들지 않게 하기 ─────────────────────────
let keepAliveTimer = null;
function keepAlive(on) {
  if (on && keepAliveTimer === null) {
    keepAliveTimer = setInterval(() => void chrome.runtime.getPlatformInfo(), 20_000);
  } else if (!on && keepAliveTimer !== null) {
    clearInterval(keepAliveTimer);
    keepAliveTimer = null;
  }
}

// ── 입력 검증 ────────────────────────────────────────────────────
function text(value, max, label, { required = false } = {}) {
  if (typeof value !== "string") throw new Error(`${label} 형식이 올바르지 않습니다.`);
  const trimmed = value.trim();
  if (required && !trimmed) throw new Error(`${label}을(를) 입력해 주세요.`);
  if (trimmed.length > max) throw new Error(`${label}이(가) 너무 깁니다.`);
  return trimmed;
}

function parseBoards(input) {
  if (!Array.isArray(input) || input.length === 0 || input.length > MAX_BOARDS) {
    throw new Error(`게시판은 1~${MAX_BOARDS}곳을 골라 주세요.`);
  }
  return input.map((board) => {
    const boardId = text(board?.boardId, 200, "게시판 ID", { required: true });
    if (!isKnouUrl(board?.boardUrl)) throw new Error(`${boardId}: 방송대 https 게시판 주소가 아닙니다.`);
    return {
      boardId,
      name: text(board.name ?? "", 100, "게시판 이름"),
      boardUrl: board.boardUrl,
      regionName: text(board.regionName ?? "", 100, "지역 이름"),
      status: "waiting",
      message: "대기 중",
      postUrl: "",
      submittedAt: "",
      found: null,
      matches: [],
      posts: [],
      views: null,
      checkedAt: "",
      recorded: false,
      tabId: null,
      log: [],
    };
  });
}

/** 1페이지 확인 작업 */
function parseCheckJob(input) {
  return {
    id: crypto.randomUUID(),
    kind: "check",
    createdAt: new Date().toISOString(),
    status: "running",
    cancelRequested: false,
    autoSubmit: false,
    campaignId: "",
    campaignLabel: "",
    round: 0,
    title: "",
    html: "",
    boards: parseBoards(input.boards),
  };
}

function parseJob(input) {
  if (typeof input !== "object" || input === null) throw new Error("작업 형식이 올바르지 않습니다.");
  if (input.kind === "check") return parseCheckJob(input);
  const round = Number(input.round);
  if (!Number.isInteger(round) || round < 1 || round > 999) throw new Error("차수가 올바르지 않습니다.");
  const campaignId = text(input.campaignId, 200, "홍보 묶음", { required: true });
  if (campaignId.includes("/")) throw new Error("홍보 묶음이 올바르지 않습니다.");
  if (typeof input.html !== "string" || !input.html.trim() || input.html.length > MAX_HTML_LENGTH) {
    throw new Error("HTML 내용이 비었거나 너무 깁니다.");
  }
  const boards = parseBoards(input.boards);
  return {
    id: crypto.randomUUID(),
    kind: "post",
    createdAt: new Date().toISOString(),
    status: "running",
    cancelRequested: false,
    autoSubmit: input.autoSubmit === true,
    campaignId,
    campaignLabel: text(input.campaignLabel ?? "", 100, "홍보 묶음 이름"),
    round,
    title: text(input.title, 300, "제목", { required: true }),
    html: input.html,
    boards,
  };
}

// ── 게시판 한 곳 처리 ─────────────────────────────────────────────
function boardLogger(board) {
  return (line) => {
    board.log.push(line);
    if (board.log.length > MAX_LOG_LINES) board.log.splice(0, board.log.length - MAX_LOG_LINES);
  };
}

/**
 * 등록 직후 화면에서 방금 올린 글의 주소와 조회수를 찾습니다.
 * 방송대는 등록하면 안내 페이지(/message/message.do?location=목록주소)로 보내므로, 목록으로 가서 제목이 같은 글 중 번호가 가장 큰 것을 고릅니다.
 * 지역대학은 그 목록에 전국 글이 섞여 있으므로, 처음부터 해당 지역 게시판 주소를 엽니다.
 */
async function resolvePostUrl(tabId, board, title, log) {
  const runner = createKnouRunner(log);
  const findPost = (id) => runner.runStepWithReload(id, "findPost", { title, baselineNo: board.baselineNo ?? 0, regionName: board.regionName });
  const goTo = async (url, why) => {
    log(`  · ${why}`);
    await chrome.tabs.update(tabId, { url });
    await sleep(500);
    await waitForTabComplete(tabId, 30000).catch(() => undefined);
  };

  await sleep(1500);
  const current = new URL((await chrome.tabs.get(tabId)).url);
  if (/\/artclView\.do$/.test(current.pathname)) return { postUrl: current.href, views: null };
  // 등록 안내 페이지(/message/message.do?location=목록주소)면 목록으로 갑니다.
  const location = current.pathname.endsWith("/message/message.do") ? current.searchParams.get("location") : null;
  if (board.regionName) await goTo(board.boardUrl, "해당 지역 게시판 목록으로 이동");
  else if (location) await goTo(new URL(location, current.origin).href, "등록 안내 페이지 → 게시판 목록으로 이동");

  let found = await findPost(tabId);
  // 지금 화면에서 못 찾으면(안내 화면이 다른 모양 등) 게시판 목록을 직접 열어 한 번 더 찾습니다.
  if (!found.ok) {
    await goTo(board.boardUrl, "게시판 목록을 다시 열어 글 주소 찾기");
    found = await findPost(tabId);
  }
  return found.ok && isKnouUrl(found.postUrl) ? { postUrl: found.postUrl, views: found.views ?? null } : { postUrl: "", views: null };
}

async function markSubmitted(board, tabId, title, known = {}) {
  const log = boardLogger(board);
  updateBoard(board, { status: "working", message: "등록 확인, 게시글 주소 찾는 중" });
  await persist();
  let postUrl = isKnouUrl(known.postUrl) ? known.postUrl : "";
  let views = postUrl ? (known.views ?? null) : null;
  if (!postUrl) {
    try {
      ({ postUrl, views } = await resolvePostUrl(tabId, board, title, log));
    } catch (error) {
      log(`❌ 주소 찾기 오류: ${error instanceof Error ? error.message : String(error)}`);
    }
  }
  updateBoard(board, {
    status: "submitted",
    submittedAt: new Date().toISOString(),
    postUrl,
    views,
    message: postUrl ? "등록 완료" : "등록은 됐지만 목록에서 글 주소를 찾지 못했습니다. 기록에서 링크를 직접 넣어 주세요.",
  });
  await persist();
}

/** 게시판 목록 1페이지를 열어 그로스로그 글이 있는지 보고 탭을 닫습니다. */
async function processCheck(board) {
  const log = boardLogger(board);
  const runner = createKnouRunner(log);
  log(`▶ ${board.name || board.boardId}: ${board.boardUrl}`);
  const tab = await chrome.tabs.create({ url: board.boardUrl, active: false });
  try {
    await waitForTabComplete(tab.id, 30000);
    const scanned = await runner.runStepWithReload(tab.id, "scanFirstPage", { regionName: board.regionName });
    if (!scanned.ok) return { status: "failed", message: scanned.message, code: scanned.code };
    // 조회수를 못 읽어도 1페이지 확인 결과는 남깁니다.
    const searched = await runner.runStepWithReload(tab.id, "searchPosts", { regionName: board.regionName }).catch((error) => {
      log(`  · 조회수 읽기 오류: ${error instanceof Error ? error.message : String(error)}`);
      return null;
    });
    updateBoard(board, { posts: searched?.ok ? searched.posts : [] });
    updateBoard(board, { found: scanned.found, matches: scanned.matches ?? [], checkedAt: new Date().toISOString() });
    const first = scanned.matches?.[0]?.title;
    return {
      status: "checked",
      message: scanned.found ? `1페이지에 있음${first ? `: ${first}` : ""}` : "1페이지에 그로스로그 글 없음",
    };
  } finally {
    await chrome.tabs.remove(tab.id).catch(() => undefined);
  }
}

async function processBoard(job, board) {
  if (job.kind === "check") return processCheck(board);
  const log = boardLogger(board);
  const runner = createKnouRunner(log);
  const fail = (message, code = "") => ({ status: "failed", message, code });

  log(`▶ ${board.name || board.boardId}: ${board.boardUrl}`);
  const tab = await chrome.tabs.create({ url: board.boardUrl, active: false });
  updateBoard(board, { tabId: tab.id, message: "게시판 여는 중" });
  await waitForTabComplete(tab.id, 30000);

  const inspected = await runner.runStepWithReload(tab.id, "inspect", { regionName: board.regionName });
  if (inspected.code === "LOGIN_REQUIRED") return fail("방송대 로그인이 필요합니다.", "LOGIN_REQUIRED");
  if (!inspected.ok) return fail(inspected.message, inspected.code);
  // 등록 뒤 목록에서 "새로 생긴 같은 제목 글"을 가려낼 기준 번호
  updateBoard(board, { baselineNo: Number(inspected.maxArticleNo) || 0 });

  updateBoard(board, { message: "글쓰기 화면 여는 중" });
  const opened = await runner.clickWriteAndFollow(tab.id);
  if (opened.error) return fail(opened.error.message, opened.error.code);
  const formTabId = opened.tabId;
  updateBoard(board, { tabId: formTabId, message: "제목·본문 채우는 중" });

  const filled = await runner.runStepWithReload(formTabId, "fillForm", {
    title: job.title,
    html: job.html,
    regionName: board.regionName,
  });
  if (!filled.ok) return fail(filled.message, filled.code);

  if (!job.autoSubmit) {
    return { status: "filled", message: "내용을 채웠습니다. 방송대 탭에서 확인하고 직접 등록해 주세요." };
  }

  // 자동 등록: 여기서부터는 실제로 글이 올라갑니다. 확인이 애매하면 다시 시도하지 않고 사람에게 넘깁니다.
  // "저장"을 누르면 방송대는 곧바로 완료 화면으로 넘어가서, 등록 단계 스크립트의 응답이 영영 오지 않을 수 있습니다.
  // 그래서 스크립트 응답과 페이지 이동 중 먼저 오는 쪽을 봅니다. 이동했으면 응답을 기다리지 않습니다.
  updateBoard(board, { message: "등록 중" });
  const watch = runner.watchNavigation(formTabId);
  let stopped = false;
  try {
    const stepResult = runner.runStep(formTabId, "submit").then(
      (output) => ({ output }),
      (error) => ({ error }),
    );
    const navigated = (async () => {
      while (!watch.navigated && !stopped) await sleep(200);
      return { navigated: true };
    })();
    const first = await Promise.race([stepResult, navigated, sleep(25000).then(() => ({ timeout: true }))]);

    if (first.output && !first.output.ok && !watch.navigated) return fail(first.output.message, first.output.code);
    if (first.error && !isFrameGoneError(first.error) && !watch.navigated) throw first.error;
    if (watch.navigated || first.error) log("  · 저장 후 페이지가 바뀜 (등록 진행)");

    // 확인 창을 거치는 게시판은 YES 뒤에 이동하므로 조금 더 기다립니다.
    const deadline = Date.now() + 20000;
    while (!watch.navigated && Date.now() < deadline) await sleep(300);
  } finally {
    stopped = true;
    watch.stop();
  }
  if (!watch.navigated) {
    return {
      status: "needsCheck",
      message: "저장 버튼을 눌렀지만 페이지 이동을 확인하지 못했습니다. 방송대 탭에서 등록됐는지 확인해 주세요.",
    };
  }
  await waitForTabComplete(formTabId, 30000).catch(() => undefined);
  await markSubmitted(board, formTabId, job.title);
  return null; // markSubmitted가 상태를 이미 정했습니다.
}

// ── 작업 실행 ────────────────────────────────────────────────────
async function runJob(jobId) {
  await ready;
  keepAlive(true);
  try {
    for (;;) {
      const job = findJob(jobId);
      if (!job || job.status !== "running") return;
      if (job.cancelRequested) {
        for (const board of job.boards) {
          if (board.status === "waiting") updateBoard(board, { status: "cancelled", message: "작업을 멈춰 진행하지 않았습니다." });
        }
        job.status = "done";
        await persist();
        return;
      }
      const board = job.boards.find((item) => item.status === "waiting");
      if (!board) {
        job.status = "done";
        await persist();
        return;
      }

      updateBoard(board, { status: "working", message: "시작" });
      await persist();
      let outcome;
      try {
        outcome = await processBoard(job, board);
      } catch (error) {
        outcome = { status: "failed", message: error instanceof Error ? error.message : String(error) };
      }
      if (outcome) updateBoard(board, { status: outcome.status, message: outcome.message, code: outcome.code ?? "" });

      // 로그인이 풀렸으면 나머지도 다 실패하므로 멈추고 사람을 기다립니다.
      if (outcome?.code === "LOGIN_REQUIRED") {
        updateBoard(board, { status: "waiting", message: "방송대 로그인이 필요합니다. 로그인 후 '이어서 진행'을 눌러 주세요." });
        job.status = "paused";
        job.pauseReason = "LOGIN_REQUIRED";
        if (board.tabId !== null) await chrome.tabs.update(board.tabId, { active: true }).catch(() => undefined);
      }
      await persist();
    }
  } finally {
    keepAlive(jobs.some(isActive));
  }
}

// 서비스 워커가 작업 중에 다시 시작되면, 처리하던 게시판은 결과를 알 수 없으니 "확인 필요"로 두고 나머지를 이어 갑니다.
void ready.then(async () => {
  let resumed = false;
  for (const job of jobs) {
    if (job.status !== "running") continue;
    for (const board of job.boards) {
      if (board.status === "working") {
        updateBoard(board, {
          status: "needsCheck",
          message: "확장이 중간에 다시 시작되어 결과를 확인하지 못했습니다. 방송대에서 등록 여부를 확인해 주세요.",
        });
      }
    }
    resumed = true;
  }
  if (!resumed) return;
  await persist();
  for (const job of jobs) if (job.status === "running") void runJob(job.id);
});

// ── 자동 등록을 끈 경우: 사람이 등록하면 알아채기 ────────────────────
function filledBoardByTab(tabId) {
  for (const job of jobs) {
    for (const board of job.boards) {
      if (board.status === "filled" && board.tabId === tabId) return { job, board };
    }
  }
  return null;
}

// 채워 둔 탭에서 페이지가 새로 뜰 때마다(저장 → 완료 안내 → 목록 등) 등록됐는지 확인합니다.
// 완료 화면 주소는 게시판마다 다를 수 있어 주소가 아니라 화면 내용(완료 안내·목록의 새 글)으로 판단합니다.
const detecting = new Set();
chrome.tabs.onUpdated.addListener((tabId, info) => {
  if (info.status !== "complete") return;
  void ready.then(async () => {
    const found = filledBoardByTab(tabId);
    if (!found || detecting.has(tabId)) return;
    detecting.add(tabId);
    try {
      const runner = createKnouRunner(boardLogger(found.board));
      const detected = await runner
        .runStepWithReload(tabId, "detectSubmitted", { title: found.job.title, baselineNo: found.board.baselineNo ?? 0, regionName: found.board.regionName })
        .catch(() => null);
      if (!detected?.done || found.board.status !== "filled") return;
      boardLogger(found.board)("▶ 방송대 탭에서 등록을 감지했습니다.");
      await markSubmitted(found.board, tabId, found.job.title, detected);
    } finally {
      detecting.delete(tabId);
    }
  });
});

chrome.tabs.onRemoved.addListener((tabId) => {
  void ready.then(async () => {
    const found = filledBoardByTab(tabId);
    if (!found) return;
    updateBoard(found.board, { status: "notSubmitted", message: "등록하지 않고 탭을 닫았습니다.", tabId: null });
    await persist();
  });
});

// ── 어드민에서 오는 메시지 ─────────────────────────────────────────
async function handleMessage(message, sender) {
  if (!sender.origin || !isAllowedOrigin(sender.origin)) {
    return { ok: false, message: "허용되지 않은 주소에서 보낸 요청입니다." };
  }
  await ready;
  switch (message?.type) {
    case "ping":
      return { ok: true, version: chrome.runtime.getManifest().version };

    case "startJob": {
      const running = jobs.find((job) => job.status === "running" || job.status === "paused");
      if (running) return { ok: false, message: "이미 진행 중인 게시 작업이 있습니다. 끝나거나 멈춘 뒤에 다시 시작해 주세요." };
      const job = parseJob(message.job);
      jobs.push(job);
      await persist();
      void runJob(job.id);
      return { ok: true, jobId: job.id };
    }

    case "getJob":
      return { ok: true, job: publicJob(message.jobId ? findJob(message.jobId) : latestJob()) };

    case "resumeJob": {
      const job = findJob(message.jobId);
      if (!job || job.status !== "paused") return { ok: false, message: "이어서 진행할 작업이 없습니다." };
      job.status = "running";
      job.pauseReason = "";
      await persist();
      void runJob(job.id);
      return { ok: true };
    }

    case "cancelJob": {
      const job = findJob(message.jobId);
      if (!job) return { ok: false, message: "작업을 찾을 수 없습니다." };
      job.cancelRequested = true;
      if (job.status === "paused") {
        job.status = "running";
        void runJob(job.id);
      }
      await persist();
      return { ok: true };
    }

    case "ackBoards": {
      const job = findJob(message.jobId);
      if (!job || !Array.isArray(message.boardIds)) return { ok: false, message: "작업을 찾을 수 없습니다." };
      for (const board of job.boards) if (message.boardIds.includes(board.boardId)) board.recorded = true;
      await persist();
      return { ok: true };
    }

    case "focusBoard": {
      const job = findJob(message.jobId);
      const board = job?.boards.find((item) => item.boardId === message.boardId);
      if (!board || board.tabId === null) return { ok: false, message: "열려 있는 방송대 탭이 없습니다." };
      const tab = await chrome.tabs.update(board.tabId, { active: true }).catch(() => null);
      if (!tab) return { ok: false, message: "방송대 탭이 이미 닫혔습니다." };
      await chrome.windows.update(tab.windowId, { focused: true }).catch(() => undefined);
      return { ok: true };
    }

    default:
      return { ok: false, message: "알 수 없는 요청입니다." };
  }
}

chrome.runtime.onMessageExternal.addListener((message, sender, sendResponse) => {
  handleMessage(message, sender).then(sendResponse, (error) =>
    sendResponse({ ok: false, message: error instanceof Error ? error.message : String(error) }),
  );
  return true; // 비동기로 응답합니다.
});

// 툴바 아이콘을 누르면 시험 화면을 새 탭으로 엽니다.
chrome.action.onClicked.addListener(() => {
  void chrome.tabs.create({ url: chrome.runtime.getURL("spike.html") });
});
