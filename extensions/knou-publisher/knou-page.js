/**
 * 방송대 탭 안(페이지 MAIN world)에서 실행되는 단계 함수
 *
 * chrome.scripting.executeScript({ func }) 는 함수 본문만 직렬화해서 넘기므로,
 * 이 함수는 바깥 변수를 참조하지 않고 필요한 도우미를 모두 안에 둡니다.
 *
 * 기존 연결 앱(growth-log-publisher)의 Playwright 로직에서 검증된 셀렉터와 순서를 옮겨 왔습니다.
 * 안전 원칙: 최종 등록 버튼은 `submit` 단계에서만 누릅니다. 다른 단계는 등록하지 않습니다.
 *
 * @param {"inspect" | "clickWrite" | "fillForm" | "acceptNotice" | "submit" | "findPost" | "detectSubmitted" | "scanFirstPage" | "searchPosts"} step - 실행할 단계
 * @param {{ title?: string, html?: string, regionName?: string, timeoutMs?: number, baselineNo?: number }} payload - 단계 입력값
 * @returns {Promise<{ ok: boolean, code?: string, message: string, log: string[], url: string }>} 단계 결과와 진단 로그
 */
export async function runKnouStep(step, payload) {
  const log = [];
  const note = (message) => log.push(message);
  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const result = (ok, message, extra = {}) => ({ ok, message, log, url: location.href, ...extra });

  // ── 문서·프레임 탐색 ─────────────────────────────────────────────
  // 같은 출처 iframe은 contentDocument로 바로 들어갈 수 있습니다. 다른 출처 iframe은 기록만 남깁니다.
  const collectDocuments = () => {
    const docs = [];
    const blocked = [];
    const walk = (doc, label) => {
      docs.push({ doc, label });
      for (const frame of doc.querySelectorAll("iframe, frame")) {
        try {
          const child = frame.contentDocument;
          if (child) walk(child, `${label} > ${frame.id || frame.name || frame.getAttribute("src") || "iframe"}`);
        } catch {
          blocked.push(frame.getAttribute("src") || frame.id || "iframe");
        }
      }
    };
    walk(document, "top");
    return { docs, blocked };
  };

  const isVisible = (element) => {
    if (!element || !element.isConnected) return false;
    const view = element.ownerDocument.defaultView;
    const style = view.getComputedStyle(element);
    if (style.visibility === "hidden" || style.display === "none") return false;
    return element.getClientRects().length > 0;
  };

  const labelOf = (element) =>
    (element.value || element.textContent || element.getAttribute("title") || element.getAttribute("aria-label") || "")
      .replace(/\s+/g, " ")
      .trim();

  /** 후보 찾기 함수 목록을 순서대로 돌며 처음 보이는 요소를 반환합니다. */
  const findFirst = (finders) => {
    const { docs } = collectDocuments();
    for (const [name, finder] of finders) {
      for (const { doc, label } of docs) {
        let candidates = [];
        try {
          candidates = finder(doc);
        } catch {
          continue;
        }
        const visible = candidates.find(isVisible);
        if (visible) return { element: visible, how: `${name} @ ${label}` };
      }
    }
    return null;
  };

  const bySelector = (selector) => (doc) => [...doc.querySelectorAll(selector)];
  const byText = (selector, pattern) => (doc) => [...doc.querySelectorAll(selector)].filter((el) => pattern.test(labelOf(el)));

  const click = (element) => {
    element.scrollIntoView({ block: "center" });
    element.click();
  };

  const assignValue = (element, value) => {
    const view = element.ownerDocument.defaultView;
    if (element instanceof view.HTMLTextAreaElement || element instanceof view.HTMLInputElement) {
      // React 등 프레임워크가 value setter를 감싸는 경우를 위해 원래 setter로 넣습니다.
      const proto = element instanceof view.HTMLTextAreaElement ? view.HTMLTextAreaElement.prototype : view.HTMLInputElement.prototype;
      Object.getOwnPropertyDescriptor(proto, "value").set.call(element, value);
    } else {
      element.innerHTML = value;
    }
    element.dispatchEvent(new view.InputEvent("input", { bubbles: true, inputType: "insertText", data: null }));
    element.dispatchEvent(new view.Event("change", { bubbles: true }));
  };

  // ── 화면 요소 정의 (연결 앱과 같은 우선순위) ─────────────────────────
  const WRITE_TEXT = /^(새\s*글(\s*쓰기)?|글\s*쓰기|게시글\s*(쓰기|작성)|글\s*작성|작성)$/;
  const writeControlFinders = [
    ["글쓰기 텍스트 링크/버튼", byText("a, button", WRITE_TEXT)],
    ["글쓰기 input 버튼", bySelector('input[type="button"][value*="글쓰기"], input[type="submit"][value*="글쓰기"], input[type="button"][value*="작성"], input[type="submit"][value*="작성"]')],
    ["write/insert 링크", bySelector('a[href*="write" i], a[href*="insert" i], button[onclick*="write" i], button[onclick*="insert" i], a[onclick*="write" i], a[onclick*="insert" i]')],
  ];

  const titleFinders = [
    ["#post-title-inp", bySelector("#post-title-inp")],
    ['input[name="artclSj"]', bySelector('input[name="artclSj"], #artclSj')],
    ['#sj (방송대 학과 게시판)', bySelector('input#sj, input[name="sj"]')],
    ["제목 placeholder", bySelector('textarea[placeholder*="제목"], input[placeholder*="제목"]')],
    ["제목 label", (doc) => [...doc.querySelectorAll("label")].filter((l) => /제목/.test(l.textContent || "")).map((l) => (l.htmlFor ? doc.getElementById(l.htmlFor) : l.querySelector("input, textarea"))).filter(Boolean)],
    ["name*=title/sj", bySelector('input[name*="title" i], input[name*="sj" i]')],
  ];

  const namoSourceFinders = [
    ["#NamoSE_editorhtml_editor", bySelector("textarea#NamoSE_editorhtml_editor")],
    ['[id$="_editorhtml_editor"]', bySelector('textarea[id$="_editorhtml_editor" i]')],
    ["textarea.NamoSE_html_frame", bySelector("textarea.NamoSE_html_frame")],
    ["HTML 편집 모드 title", bySelector('textarea[title*="HTML 편집 모드"]')],
  ];

  const namoHtmlTabFinders = [
    ["a#html.NamoSE_btn_modebar", bySelector('a#html.NamoSE_btn_modebar, a[name="html"].NamoSE_btn_modebar')],
    ["#NamoSE_editorhtml", bySelector('#NamoSE_editorhtml, [id$="_editorhtml" i]')],
    ["HTML 탭 텍스트", byText("li, a, button, span, [role='tab']", /^HTML$/i)],
  ];

  const fallbackEditorFinders = [
    ["contenteditable textbox", bySelector('[contenteditable="true"][role="textbox"], .cke_editable, .ProseMirror, body[contenteditable="true"], [contenteditable="true"]')],
    ["본문 textarea(artclCn)", bySelector('textarea[name="artclCn"], textarea#artclCn, textarea[name*="content" i], textarea[name*="cn" i]')],
  ];

  const isLoginOrErrorPage = () => /\/error\.html/.test(location.pathname) || /\/login(?:[/?#]|$)/i.test(location.href);

  const hasCaptcha = () =>
    collectDocuments().docs.some(({ doc }) => doc.querySelector('iframe[src*="recaptcha" i], iframe[src*="hcaptcha" i], .g-recaptcha, .h-captcha, [data-sitekey]'));

  const NOTICE_TEXT = /장애인\s*웹\s*접근성/;
  const YES_TEXT = /^(YES|예|확인|동의|닫기|확인했습니다)$/i;
  const CLICKABLE = 'input[type="button"], input[type="submit"], input[type="image"], button, a, [role="button"], [onclick]';
  const clickableLabel = (el) => labelOf(el) || el.getAttribute("alt") || "";

  /** 접근성 안내 문구를 담은, 화면에 보이는 가장 작은 덩어리를 찾습니다. */
  const findNoticeBox = () => {
    for (const { doc, label } of collectDocuments().docs) {
      if (!NOTICE_TEXT.test(doc.body?.innerText || "")) continue;
      let box = null;
      for (const el of doc.body.querySelectorAll("*")) {
        if (!isVisible(el) || !NOTICE_TEXT.test(el.innerText || "")) continue;
        box = el; // 문서 순서상 뒤에 오는 것이 더 안쪽(작은) 요소입니다.
      }
      if (!box) continue;
      // 문구만 든 작은 요소라면, YES 버튼이 함께 든 바깥 덩어리까지 넓힙니다.
      let scope = box;
      for (let depth = 0; depth < 6 && scope.parentElement; depth += 1) {
        if ([...scope.querySelectorAll(CLICKABLE)].some(isVisible)) break;
        scope = scope.parentElement;
      }
      return { scope, label };
    }
    return null;
  };

  /** 글쓰기 화면의 "장애인 웹 접근성 준수 … 이미지 붙여넣기" 안내 레이어에서 YES를 누릅니다. */
  const acceptAccessibilityNotice = () => {
    const notice = findNoticeBox();
    if (!notice) return false;
    // 안전장치: 폼을 제출할 수 있는 버튼(submit, form 안의 type 없는 button)은 절대 누르지 않습니다.
    const canSubmit = (el) => !el.classList.contains("confirmBtnOk") && (el.type === "submit" || (el.tagName === "BUTTON" && !el.getAttribute("type") && el.closest("form")));
    const buttons = [...notice.scope.querySelectorAll(CLICKABLE)].filter((el) => isVisible(el) && !canSubmit(el));
    const yes = buttons.find((el) => el.classList.contains("confirmBtnOk"))
      ?? buttons.find((el) => YES_TEXT.test(clickableLabel(el)));
    if (!yes) return false;
    click(yes);
    return true;
  };

  /** 안내 레이어가 보이는데 누르지 못했을 때, 어떻게 생겼는지 로그로 남깁니다. */
  const describeNotice = () => {
    const notice = findNoticeBox();
    if (!notice) return "접근성 안내 문구가 화면에 보이지 않음";
    const { scope, label } = notice;
    const buttons = [...scope.querySelectorAll(CLICKABLE)].filter(isVisible)
      .map((el) => `<${el.tagName.toLowerCase()}${el.id ? `#${el.id}` : ""}${el.className ? `.${String(el.className).trim().replace(/\s+/g, ".")}` : ""}> "${clickableLabel(el).slice(0, 20)}"`);
    return `안내 레이어 발견 @ ${label}: <${scope.tagName.toLowerCase()}${scope.id ? `#${scope.id}` : ""}${scope.className ? `.${String(scope.className).trim().replace(/\s+/g, ".")}` : ""}> 버튼 ${buttons.length}개 [${buttons.slice(0, 6).join(", ")}]`;
  };

  /**
   * 브라우저 기본 alert/confirm 창은 떠 있는 동안 페이지 스크립트를 모두 멈춥니다.
   * 글쓰기 화면을 여는 동안만 쓰는 목록 페이지에서는 창을 띄우지 않고 내용만 기록하고, confirm은 "확인"으로 답합니다.
   * (최종 등록 단계에서는 쓰지 않습니다.)
   *
   * 방송대는 alert/confirm을 자체 레이어 함수(confirm(메시지, 콜백, …))로 바꿔 두었습니다.
   * 그걸 덮어쓰면 콜백이 불리지 않아 글쓰기 화면으로 넘어가지 않으므로, 브라우저 기본 함수일 때만 바꿉니다.
   */
  const muteDialogs = () => {
    if (window.__growthLogDialogs) return;
    window.__growthLogDialogs = [];
    const isNative = (fn) => /\[native code\]/.test(Function.prototype.toString.call(fn));
    if (isNative(window.alert)) {
      window.alert = (message) => void window.__growthLogDialogs.push(`alert: ${message}`);
    }
    if (isNative(window.confirm)) {
      window.confirm = (message) => {
        window.__growthLogDialogs.push(`confirm(확인 처리): ${message}`);
        return true;
      };
    }
  };
  const drainDialogs = () => {
    const messages = window.__growthLogDialogs ?? [];
    if (window.__growthLogDialogs) window.__growthLogDialogs = [];
    return messages;
  };

  /** 방송대 글 주소에서 글 번호를 뽑습니다. 경로형(/2284/800123/artclView.do)과 enc(base64)형을 모두 처리합니다. */
  const articleNo = (href) => {
    try {
      const url = new URL(href, location.href);
      const candidates = [url.pathname];
      const enc = url.searchParams.get("enc");
      if (enc) {
        try {
          candidates.push(decodeURIComponent(atob(enc)));
        } catch {
          // enc가 깨졌으면 경로만 봅니다.
        }
      }
      for (const candidate of candidates) {
        const match = /\/(\d+)\/artclView\.do/.exec(candidate);
        if (match) return Number(match[1]);
      }
    } catch {
      // 주소가 아니면 무시
    }
    return null;
  };

  /** 목록에서 글이 놓인 행의 작성일(YYYY-MM-DD)과 조회수를 읽습니다. */
  const rowInfo = (anchor) => {
    const row = anchor.closest("tr");
    const date = /(\d{4})[.-](\d{2})[.-](\d{2})/.exec(row?.querySelector(".td-date")?.textContent || "");
    const views = (row?.querySelector(".td-access")?.textContent || "").replace(/[^\d]/g, "");
    return { date: date ? `${date[1]}-${date[2]}-${date[3]}` : "", views: views ? Number(views) : null };
  };

  // 지역대학 13곳은 게시판 하나를 함께 씁니다. 처음 열면 전국 글이 섞인 목록이 잠깐 나오고,
  // 곧 `?bbsClSeq=지역코드`로 바뀌며 그 지역 글만 남습니다. 섞인 목록에서 글을 찾으면 다른 지역 글을 집게 됩니다.
  const regionSelect = () => document.querySelector("select#lcuvCd");
  const listedRegionCode = () => document.querySelector('form[name="searchForm"] [name="bbsClSeq"]')?.value || "";
  const regionCode = () => {
    const select = regionSelect();
    if (!select) return "";
    const wanted = (payload?.regionName ?? "").replace(/\s*지역대학\s*$/, "").replace(/\s+/g, "");
    const option = wanted
      ? [...select.options].find((item) => (item.textContent || "").replace(/\s+/g, "") === wanted)
      : select.selectedOptions[0];
    return /^\d+$/.test(option?.value ?? "") ? option.value : "";
  };
  /** 지금 목록에서 글을 찾아도 되는지 (학과 게시판이거나, 해당 지역만 남은 목록) */
  const isOwnList = () => {
    if (!regionSelect()) return !payload?.regionName;
    const code = regionCode();
    return code !== "" && listedRegionCode() === code;
  };
  const waitForOwnList = async () => {
    const deadline = Date.now() + 8000;
    while (!isOwnList() && Date.now() < deadline) await sleep(200);
    return isOwnList();
  };
  const notOwnList = () => result(false, "해당 지역만 보이는 목록을 확인하지 못했습니다.", { code: "REGION_LIST_NOT_READY" });

  /** 화면(모든 프레임)의 게시글 링크를 모읍니다. 목록이 늦게 그려질 수 있어 최대 waitMs 동안 기다립니다. */
  const collectPostLinks = async (waitMs) => {
    const deadline = Date.now() + waitMs;
    let posts = [];
    while (Date.now() < deadline) {
      posts = [];
      for (const { doc } of collectDocuments().docs) {
        for (const anchor of doc.querySelectorAll("a[href]")) {
          const number = articleNo(anchor.href);
          if (number !== null) {
            posts.push({ text: (anchor.textContent || "").replace(/\s+/g, " ").trim(), href: anchor.href, number, ...rowInfo(anchor) });
          }
        }
      }
      if (posts.length) break;
      await sleep(300);
    }
    return posts;
  };

  /** 목록의 제목 링크가 올린 글 제목과 같은지 봅니다. "새글" 표시나 말줄임이 붙어도 맞춥니다. */
  const matchesTitle = (text, title) => {
    const wanted = (title ?? "").replace(/\s+/g, " ").trim();
    if (!text || !wanted) return false;
    if (text === wanted || text.includes(wanted) || wanted.includes(text)) return true;
    const truncated = text.replace(/[.…]+$/, "").trim();
    return truncated.length >= 10 && wanted.startsWith(truncated);
  };

  /** 등록 직후 방송대가 보여 주는 완료 안내 ("게시물을(를) 등록했습니다." 등) */
  const COMPLETION_TEXT = /(등록|저장)\s*(했습니다|하였습니다|되었습니다)|등록이\s*완료/;

  /** 올린 글로 보이는 목록 링크 중 가장 새 글 (등록 전 가장 큰 글 번호보다 커야 함) */
  const newestMatching = (posts, title, baselineNo) => {
    const matched = posts.filter((post) => matchesTitle(post.text, title) && post.number > baselineNo);
    if (!matched.length) return null;
    return matched.reduce((best, post) => (post.number > best.number ? post : best));
  };

  // ── 단계 ────────────────────────────────────────────────────────
  // 페이지 이동을 기다리는 동안 반복 호출하는 가벼운 단계라 진단 로그 없이 바로 끝냅니다.
  if (step === "acceptNotice") {
    const clicked = acceptAccessibilityNotice();
    for (const message of drainDialogs()) note(`방송대 알림창 → ${message}`);
    if (clicked) note("접근성 안내 레이어 YES 클릭");
    return result(clicked, clicked ? "접근성 안내 레이어 YES 클릭" : describeNotice());
  }

  note(`단계: ${step}`);
  note(`주소: ${location.href}`);
  const { docs, blocked } = collectDocuments();
  note(`문서 ${docs.length}개 탐색 가능${blocked.length ? `, 접근 불가 iframe ${blocked.length}개 (${blocked.slice(0, 3).join(", ")})` : ""}`);

  if (isLoginOrErrorPage()) {
    return result(false, "방송대 로그인이 필요합니다. 이 탭에서 로그인한 뒤 다시 시도해 주세요.", { code: "LOGIN_REQUIRED" });
  }

  if (step === "inspect") {
    const write = findFirst(writeControlFinders);
    note(write ? `글쓰기 버튼 찾음: "${labelOf(write.element)}" (${write.how})` : "글쓰기 버튼을 찾지 못함");
    const title = findFirst(titleFinders);
    if (title) note(`이미 글쓰기 화면: 제목 입력란 찾음 (${title.how})`);
    if (regionSelect()) await waitForOwnList();
    // 등록 뒤 "새로 생긴 글"을 가려내려고, 지금 목록에서 가장 큰 글 번호를 기억해 둡니다.
    const listed = await collectPostLinks(2000);
    const maxArticleNo = listed.reduce((max, post) => Math.max(max, post.number), 0);
    note(`목록 글 ${listed.length}개, 가장 큰 글 번호 ${maxArticleNo || "-"}`);
    return result(Boolean(write || title), write || title ? "게시판 화면을 확인했습니다." : "글쓰기 버튼을 찾지 못했습니다.", { maxArticleNo });
  }

  if (step === "clickWrite") {
    const write = findFirst(writeControlFinders);
    if (!write) {
      return result(false, "글쓰기 버튼을 찾지 못했습니다. 로그인 상태와 작성 권한을 확인해 주세요.", { code: "WRITE_CONTROL_NOT_FOUND" });
    }
    // 권한 없음 안내나 확인 창이 뜨면 탭이 멈추므로, 창 대신 내용을 기록합니다.
    muteDialogs();
    note(`글쓰기 버튼 클릭: "${labelOf(write.element)}" (${write.how})`);
    click(write.element);
    // 클릭 직후 같은 화면에 접근성 안내 레이어가 뜨면 바로 YES를 누릅니다 (최대 3초).
    let accepted = false;
    for (let waited = 0; waited < 3000 && !accepted; waited += 300) {
      await sleep(300);
      accepted = acceptAccessibilityNotice();
    }
    note(accepted ? "접근성 안내 레이어 YES 클릭" : describeNotice());
    const dialogs = drainDialogs();
    for (const message of dialogs) note(`방송대 알림창 → ${message}`);
    const blockingAlert = dialogs.find((message) => message.startsWith("alert:"));
    return result(!blockingAlert, blockingAlert ? `방송대 알림: ${blockingAlert.slice(7)}` : "글쓰기 버튼을 눌렀습니다.", blockingAlert ? { code: "KNOU_ALERT" } : {});
  }

  // ── 최종 등록 (자동 등록을 켠 경우에만 호출됨) ──────────────────────
  if (step === "submit") {
    if (hasCaptcha()) {
      return result(false, "CAPTCHA 확인이 필요합니다. 방송대 탭에서 직접 등록해 주세요.", { code: "CAPTCHA_REQUIRED" });
    }
    const SUBMIT_TEXT = /^(등록|저장|게시|작성\s*완료|등록하기|게시하기)$/;
    const submit = findFirst([
      ["등록 input 버튼", (doc) => [...doc.querySelectorAll('input[type="button"], input[type="submit"]')].filter((el) => SUBMIT_TEXT.test(labelOf(el)))],
      ["등록 버튼", byText("button, a", SUBMIT_TEXT)],
    ]);
    if (!submit) {
      return result(false, "등록 버튼을 찾지 못했습니다. 방송대 탭에서 직접 등록해 주세요.", { code: "SUBMIT_CONTROL_NOT_FOUND" });
    }
    note(`등록 버튼 클릭: "${labelOf(submit.element)}" (${submit.how})`);
    click(submit.element);

    // 방송대는 등록 확인·입력 오류를 자체 레이어(#confirmDivTemp 등)로 띄웁니다.
    // 취소 버튼이 있으면 "등록하시겠습니까?" 확인이라 YES를, 없으면 알림이라 내용을 기록합니다.
    const COMPLETION = /(등록|저장).{0,20}(완료|되었습니다|했습니다|성공)|완료되었습니다/;
    for (let waited = 0; waited < 6000; waited += 300) {
      await sleep(300);
      for (const { doc } of collectDocuments().docs) {
        const layer = [...doc.querySelectorAll("._alertWrap, #confirmDivTemp, .simplemodal-wrap")].find(isVisible);
        if (!layer) continue;
        const message = (layer.querySelector(".message, ._alertBody")?.innerText || layer.innerText || "").replace(/\s+/g, " ").trim();
        const ok = [...layer.querySelectorAll('.confirmBtnOk, input[type="button"], button')].find(
          (el) => isVisible(el) && (el.classList.contains("confirmBtnOk") || /^(YES|예|확인)$/i.test(labelOf(el))),
        );
        const hasCancel = [...layer.querySelectorAll('.confirmBtnCancel, input[type="button"], button')].some(
          (el) => isVisible(el) && (el.classList.contains("confirmBtnCancel") || /^(NO|아니오|취소)$/i.test(labelOf(el))),
        );
        if (hasCancel) {
          note(`등록 확인 창: "${message.slice(0, 60)}" → YES`);
          if (ok) click(ok);
          return result(true, "등록 확인 창에서 YES를 눌렀습니다.", { code: "SUBMIT_CONFIRMED" });
        }
        note(`방송대 알림: "${message.slice(0, 80)}"`);
        if (ok) click(ok);
        if (COMPLETION.test(message)) return result(true, "등록 완료 알림을 받았습니다.", { code: "SUBMIT_DONE" });
        return result(false, `방송대 알림: ${message.slice(0, 120)}`, { code: "SUBMIT_ALERT" });
      }
    }
    // 확인 창 없이 바로 넘어가는 게시판도 있으므로, 이동 여부는 바깥(확장 백그라운드)에서 판단합니다.
    return result(true, "등록 버튼을 눌렀습니다 (확인 창 없음).", { code: "SUBMIT_CLICKED" });
  }

  // ── 등록 뒤 목록에서 방금 올린 글 주소 찾기 ──────────────────────────
  if (step === "findPost") {
    const baselineNo = Number(payload?.baselineNo) || 0;
    if (!(await waitForOwnList())) return notOwnList();
    const posts = await collectPostLinks(10000);
    const newest = newestMatching(posts, payload?.title, baselineNo);
    note(`목록 글 ${posts.length}개 중 새로 올라온 같은 제목 글 ${newest ? "있음" : "없음"} (기준 번호 ${baselineNo || "-"})`);
    if (!newest) return result(false, "목록에서 방금 올린 글을 찾지 못했습니다.", { code: "POST_NOT_FOUND" });
    return result(true, "게시글 주소를 찾았습니다.", { code: "POST_FOUND", postUrl: newest.href, views: newest.views });
  }

  // ── 사람이 직접 등록했는지 알아보기 (자동 등록을 끈 경우) ─────────────────
  // 완료 안내 화면이거나, 목록에 같은 제목의 새 글이 생겼으면 등록된 것으로 봅니다.
  if (step === "detectSubmitted") {
    const baselineNo = Number(payload?.baselineNo) || 0;
    if (findFirst(titleFinders)) return result(true, "아직 글쓰기 화면입니다.", { done: false });
    const pageText = collectDocuments().docs.map(({ doc }) => doc.body?.innerText || "").join("\n");
    const completion = COMPLETION_TEXT.test(pageText) || /\/message\/message\.do$/.test(location.pathname);
    // 전국 글이 섞인 목록에서는 다른 지역 글을 새 글로 착각할 수 있어 보지 않습니다.
    const newest = isOwnList() ? newestMatching(await collectPostLinks(1500), payload?.title, baselineNo) : null;
    note(`완료 안내 ${completion ? "있음" : "없음"}, 목록의 새 글 ${newest ? "있음" : "없음"}`);
    return result(true, completion || newest ? "등록을 확인했습니다." : "등록 흔적이 없습니다.", {
      done: Boolean(completion || newest),
      postUrl: newest?.href ?? "",
      views: newest?.views ?? null,
    });
  }

  // ── 게시판 목록 1페이지에 그로스로그 글이 있는지 확인 ──────────────────
  if (step === "scanFirstPage") {
    if (!(await waitForOwnList())) return notOwnList();
    const GROWTH_LOG = /그\s*로\s*스\s*로\s*그|growth\s*-?\s*log/i;
    const posts = await collectPostLinks(10000);
    if (!posts.length) {
      return result(false, "목록에서 게시글을 찾지 못했습니다. 게시판 주소나 화면을 확인해 주세요.", { code: "LIST_NOT_FOUND" });
    }
    const seen = new Set();
    const matches = [];
    for (const post of posts) {
      if (!GROWTH_LOG.test(post.text) || seen.has(post.number)) continue;
      seen.add(post.number);
      matches.push({ title: post.text.slice(0, 120), href: post.href });
    }
    note(`1페이지 글 ${new Set(posts.map((post) => post.number)).size}개 중 그로스로그 글 ${matches.length}개`);
    return result(true, matches.length ? `그로스로그 글 ${matches.length}개 있음` : "그로스로그 글 없음", {
      code: matches.length ? "FOUND" : "NOT_FOUND",
      found: matches.length > 0,
      matches: matches.slice(0, 5),
    });
  }

  // ── 게시판 제목 검색으로 그로스로그 글의 주소·작성일·조회수 모으기 ─────────────
  // 글을 열지 않으므로 조회수가 올라가지 않습니다.
  if (step === "searchPosts") {
    if (!(await waitForOwnList())) return notOwnList();
    const form = document.querySelector('form[name="searchForm"]');
    if (!form) return result(false, "게시판 검색창을 찾지 못했습니다.", { code: "SEARCH_NOT_FOUND" });
    const found = new Map();
    for (let page = 1; page <= 5; page += 1) {
      const body = new URLSearchParams([...new FormData(form)].filter(([, value]) => typeof value === "string"));
      body.set("srchColumn", "sj");
      body.set("srchWrd", "그로스로그");
      body.set("page", String(page));
      const response = await fetch(form.action, { method: "POST", body, signal: AbortSignal.timeout(8000) });
      if (!response.ok) return result(false, `게시판 검색에 실패했습니다 (${response.status}).`, { code: "SEARCH_FAILED" });
      const doc = new DOMParser().parseFromString(await response.text(), "text/html");
      const before = found.size;
      for (const anchor of doc.querySelectorAll("tr a[href]")) {
        const href = new URL(anchor.getAttribute("href"), location.href).href;
        const number = articleNo(href);
        const text = (anchor.textContent || "").replace(/\s+/g, " ").trim();
        if (number === null || found.has(number) || !/그로스로그/.test(text)) continue;
        found.set(number, { number, href, title: text.slice(0, 200), ...rowInfo(anchor) });
      }
      if (found.size === before) break;
    }
    note(`제목 검색: 그로스로그 글 ${found.size}개`);
    return result(true, `그로스로그 글 ${found.size}개의 조회수를 읽었습니다.`, { posts: [...found.values()] });
  }

  if (step !== "fillForm") return result(false, `알 수 없는 단계: ${step}`);

  const { title = "", html = "", regionName = "", timeoutMs = 30000 } = payload ?? {};

  // 1) 글쓰기 폼이 나타날 때까지 기다리며 접근성 안내를 닫습니다.
  const deadline = Date.now() + timeoutMs;
  let titleField = null;
  while (Date.now() < deadline) {
    if (acceptAccessibilityNotice()) note("접근성 안내 레이어 YES 클릭");
    titleField = findFirst(titleFinders);
    if (titleField) break;
    await sleep(300);
  }
  if (!titleField) {
    note(describeNotice());
    return result(false, "제목 입력란을 찾지 못했습니다. 열린 화면은 그대로 두었습니다.", { code: "FORM_FIELD_NOT_FOUND" });
  }
  note(`제목 입력란 찾음 (${titleField.how})`);

  // 2) 지역대학 게시판은 분류(지역)를 먼저 고릅니다. 분류 선택이 편집기를 다시 그릴 수 있어 제목·본문보다 먼저 합니다.
  if (regionName) {
    const region = regionName.replace(/\s*지역대학\s*$/, "").trim();
    const select = findFirst([["분류 select", bySelector('#bbsClSeq1, select[onchange*="jf_selectCl"], select.sel-type:not(#bbsOpenWrdSeq)')]]);
    if (!select) {
      note("분류 선택 상자를 찾지 못함 (분류가 없는 게시판이면 정상)");
    } else {
      const normalize = (value) => value.replace(/\s+/g, "").trim();
      const options = [...select.element.options];
      const option = options.find((item) => normalize(item.textContent || "") === normalize(region))
        ?? options.find((item) => {
          const label = normalize(item.textContent || "");
          return label && (label.includes(normalize(region)) || normalize(region).includes(label));
        });
      if (!option || !option.value) {
        return result(false, `지역 분류에서 '${region}'을(를) 찾지 못했습니다. 분류를 직접 골라 주세요.`, { code: "CATEGORY_NOT_MATCHED" });
      }
      select.element.value = option.value;
      const selectView = select.element.ownerDocument.defaultView;
      select.element.dispatchEvent(new selectView.Event("change", { bubbles: true }));
      note(`분류 선택: ${option.textContent?.trim()} (${select.how})`);
      await sleep(700);
      titleField = findFirst(titleFinders) ?? titleField;
    }
  }

  // 2-1) 말머리를 골라야 하는 게시판(예: 일본학과 `#bbsOpenWrdSeq` 홍보/질문/일반)은 "홍보"를 고릅니다.
  //      고르지 않으면 저장할 때 방송대가 막습니다.
  const headerSelect = findFirst([
    ["말머리 select", bySelector('select#bbsOpenWrdSeq, select[name="bbsOpenWrdSeq"]')],
    [
      "말머리 select(문구)",
      (doc) => [...doc.querySelectorAll("select")].filter((select) => /말머리/.test(select.options[0]?.textContent || "")),
    ],
  ]);
  if (headerSelect && !headerSelect.element.value) {
    const option = [...headerSelect.element.options].find((item) => item.value && /홍보/.test(item.textContent || ""));
    if (!option) {
      const labels = [...headerSelect.element.options].map((item) => item.textContent?.trim()).filter(Boolean).join(", ");
      return result(false, `말머리에 '홍보'가 없습니다 (${labels}). 방송대 탭에서 말머리를 직접 골라 주세요.`, { code: "HEADER_NOT_MATCHED" });
    }
    headerSelect.element.value = option.value;
    const headerView = headerSelect.element.ownerDocument.defaultView;
    headerSelect.element.dispatchEvent(new headerView.Event("change", { bubbles: true }));
    note(`말머리 선택: ${option.textContent?.trim()} (${headerSelect.how})`);
  }

  // 3) 제목 → 본문 순서로 채웁니다 (동시에 하면 Namo HTML 모드 전환과 겹쳐 소스 textarea가 사라집니다).
  assignValue(titleField.element, title.trim());
  note(`제목 입력: ${titleField.element.value === title.trim() ? "확인됨" : "값이 다름"}`);

  // 4) 본문: Namo CrossEditor가 제공하는 SetBodyValue로 넣는 것이 가장 확실합니다.
  //    (실제 방송대 화면 확인 결과, HTML 탭은 click()만으로는 모드가 바뀌지 않았습니다.)
  const normalizeHtml = (value) => String(value).replace(/\s+/g, "");
  const findCrossEditor = () => {
    for (const { doc } of collectDocuments().docs) {
      const editor = doc.defaultView?.CrossEditor;
      if (editor && typeof editor.SetBodyValue === "function" && typeof editor.GetBodyValue === "function") return editor;
    }
    return null;
  };
  let crossEditor = findCrossEditor();
  const editorDeadline = Date.now() + 10000;
  while (!crossEditor && Date.now() < editorDeadline) {
    await sleep(300);
    crossEditor = findCrossEditor();
  }
  if (crossEditor) {
    try {
      crossEditor.SetBodyValue(html);
      await sleep(300);
      const matched = normalizeHtml(crossEditor.GetBodyValue()) === normalizeHtml(html);
      note(`CrossEditor.SetBodyValue 로 본문 입력: ${matched ? "확인됨" : "값이 다름 (편집기가 HTML을 정리했을 수 있음)"}`);
      if (matched) {
        if (hasCaptcha()) note("⚠️ CAPTCHA가 있는 화면입니다. 실제 등록 시에는 사람이 직접 풀어야 합니다.");
        return result(true, "제목과 HTML을 채웠습니다. 내용을 확인하고, 시험이 끝나면 등록하지 말고 탭을 닫아 주세요.", { code: "FILLED_CROSSEDITOR" });
      }
    } catch (error) {
      note(`CrossEditor 입력 실패: ${error instanceof Error ? error.message : String(error)}`);
    }
  } else {
    note("CrossEditor 객체를 찾지 못함 → HTML 탭 방식으로 시도");
  }

  let source = findFirst(namoSourceFinders);
  if (!source) {
    const tab = findFirst(namoHtmlTabFinders);
    if (tab) {
      note(`Namo HTML 탭 클릭 (${tab.how})`);
      const tabView = tab.element.ownerDocument.defaultView;
      for (const type of ["mousedown", "mouseup"]) {
        tab.element.dispatchEvent(new tabView.MouseEvent(type, { bubbles: true, cancelable: true, view: tabView }));
      }
      click(tab.element);
      const tabDeadline = Date.now() + 5000;
      while (!source && Date.now() < tabDeadline) {
        await sleep(200);
        source = findFirst(namoSourceFinders);
      }
    } else {
      note("Namo HTML 탭을 찾지 못함");
    }
  }

  if (source) {
    note(`Namo HTML 소스 textarea 찾음 (${source.how})`);
    assignValue(source.element, html);
    const view = source.element.ownerDocument.defaultView;
    source.element.dispatchEvent(new view.KeyboardEvent("keyup", { bubbles: true, key: "End" }));
    source.element.dispatchEvent(new view.FocusEvent("blur", { bubbles: true }));
    const matched = source.element.value === html;
    note(`HTML 입력: ${matched ? "확인됨" : "값이 다름"}`);
    if (matched) {
      if (hasCaptcha()) note("⚠️ CAPTCHA가 있는 화면입니다. 실제 등록 시에는 사람이 직접 풀어야 합니다.");
      return result(true, "제목과 HTML을 채웠습니다. 내용을 확인하고, 시험이 끝나면 등록하지 말고 탭을 닫아 주세요.", { code: "FILLED_NAMO" });
    }
  }

  const fallback = findFirst(fallbackEditorFinders);
  if (!fallback) {
    return result(false, "HTML 내용 입력란을 찾지 못했습니다. 열린 화면은 그대로 두었습니다.", { code: "FORM_FIELD_NOT_FOUND" });
  }
  assignValue(fallback.element, html);
  note(`대체 편집기에 HTML 입력 (${fallback.how})`);
  if (hasCaptcha()) note("⚠️ CAPTCHA가 있는 화면입니다. 실제 등록 시에는 사람이 직접 풀어야 합니다.");
  return result(true, "제목과 HTML을 채웠습니다(대체 편집기). 화면에 제대로 보이는지 확인해 주세요.", { code: "FILLED_FALLBACK" });
}
