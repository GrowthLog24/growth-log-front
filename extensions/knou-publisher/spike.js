import { createKnouRunner, isKnouUrl, waitForTabComplete } from "./knou-runner.js";

/**
 * 시험 화면 컨트롤러
 *
 * 1) 게시판 탭을 열고 진단 → 2) 글쓰기 버튼 클릭 → 3) 제목·HTML 채우기 까지만 합니다.
 * 방송대 최종 등록은 하지 않습니다.
 */

const $ = (id) => document.getElementById(id);
const logBox = $("log");
let boardTabId = null;

function writeLog(line) {
  logBox.textContent += `${line}\n`;
  logBox.scrollTop = logBox.scrollHeight;
}

const { runStep, runStepWithReload, clickWriteAndFollow } = createKnouRunner(writeLog);

function readForm() {
  return {
    boardUrl: $("boardUrl").value.trim(),
    regionName: $("isRegional").checked ? $("regionName").value.trim() : "",
    title: $("title").value,
    html: $("html").value,
  };
}

function setBusy(busy) {
  for (const button of document.querySelectorAll("button[data-action]")) button.disabled = busy;
}

async function openAndInspect() {
  const { boardUrl } = readForm();
  if (!isKnouUrl(boardUrl)) {
    writeLog("❌ 방송대(knou.ac.kr) https 게시판 주소를 입력해 주세요.");
    return;
  }
  writeLog(`\n▶ 게시판 열기: ${boardUrl}`);
  const tab = await chrome.tabs.create({ url: boardUrl, active: true });
  boardTabId = tab.id;
  await waitForTabComplete(boardTabId);
  await runStep(boardTabId, "inspect");
}

async function fillWriteForm() {
  const form = readForm();
  if (!form.title.trim() || !form.html.trim()) {
    writeLog("❌ 제목과 HTML을 입력해 주세요.");
    return;
  }
  if (boardTabId === null) {
    await openAndInspect();
    if (boardTabId === null) return;
  }
  writeLog("\n▶ 글쓰기 화면 열기");
  const opened = await clickWriteAndFollow(boardTabId);
  if (!opened.tabId) return;
  const formTabId = opened.tabId;
  writeLog("\n▶ 제목·HTML 채우기 (등록은 하지 않음)");
  await runStepWithReload(formTabId, "fillForm", { title: form.title, html: form.html, regionName: form.regionName });
  // 방송대 탭을 앞으로 가져오는 것은 편의 기능입니다. 사용자가 탭을 만지는 중이면 Chrome이 거절하므로 실패해도 넘어갑니다.
  await chrome.tabs.update(formTabId, { active: true }).catch(() => writeLog("  · 방송대 탭으로 자동 전환은 못 했습니다. 직접 눌러 확인해 주세요."));
}

async function guarded(task) {
  setBusy(true);
  try {
    await task();
  } catch (error) {
    writeLog(`❌ 오류: ${error instanceof Error ? error.message : String(error)}`);
  } finally {
    setBusy(false);
  }
}

$("inspect").addEventListener("click", () => void guarded(openAndInspect));
$("fill").addEventListener("click", () => void guarded(fillWriteForm));
$("reset").addEventListener("click", () => {
  boardTabId = null;
  writeLog("\n(게시판 탭 연결을 초기화했습니다. 다음 실행 때 새 탭을 엽니다.)");
});
$("copy").addEventListener("click", () => {
  void navigator.clipboard.writeText(logBox.textContent).then(() => writeLog("(로그를 클립보드에 복사했습니다.)"));
});
$("isRegional").addEventListener("change", () => {
  $("regionName").disabled = !$("isRegional").checked;
});
