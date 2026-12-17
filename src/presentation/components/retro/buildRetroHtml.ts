/**
 * "폼으로 쓰기" 내용을 회고 양식 HTML에 채워 넣습니다. (브라우저 전용)
 *
 * 양식(`/downloads/reflection-2026-template.html`)의 [HTML로 저장] 결과와 같은 모양이 되도록,
 * 양식 안 표시(data-kw, data-month, data-photo …)를 찾아 글·사진을 넣고 빈 칸은 숨김 처리합니다.
 */

import type { RetroFormContent } from "@/domain/retro/formContent";

export const RETRO_TEMPLATE_URL = "/downloads/reflection-2026-template.html";

function setText(el: Element | null, text: string) {
  if (el) el.textContent = text.trim();
}

function setPhoto(slot: Element | null, dataUrl: string | null) {
  if (!slot) return;
  const img = slot.querySelector("img");
  if (dataUrl && img) {
    img.setAttribute("src", dataUrl);
    slot.classList.add("has-img");
  } else {
    img?.removeAttribute("src");
    slot.classList.remove("has-img");
  }
}

/** 양식의 [HTML로 저장]과 같은 규칙으로 빈 칸을 숨김 처리합니다. */
function markEmpty(root: Element) {
  const q = (sel: string) => Array.from(root.querySelectorAll(sel));
  for (const el of q("[data-edit], [data-kw-mirror]")) {
    if (!(el.textContent ?? "").trim()) el.classList.add("is-empty");
  }
  for (const el of q("[data-photo]")) {
    if (!el.classList.contains("has-img")) el.classList.add("is-empty");
  }
  for (const el of q("[data-month]")) {
    const text = el.querySelector("[data-edit]");
    if (text && !(text.textContent ?? "").trim() && !el.querySelector(".has-img")) el.classList.add("is-empty");
  }
  for (const el of q("[data-axis]")) {
    if (!el.querySelector(".on")) el.classList.add("is-empty");
  }
}

/**
 * 양식 HTML에 폼 내용을 채운 회고 HTML을 만듭니다.
 *
 * @param {string} template - 양식 HTML 원문
 * @param {readonly string[]} keywords - 키워드 3개
 * @param {RetroFormContent} content - 폼 내용
 * @returns {string} 완성된 회고 HTML
 * @throws {Error} 양식에서 회고 영역(#retro)을 찾지 못한 경우
 */
export function buildRetroHtml(template: string, keywords: readonly string[], content: RetroFormContent): string {
  const doc = new DOMParser().parseFromString(template, "text/html");
  const root = doc.getElementById("retro");
  if (!root) {
    throw new Error("회고 양식을 읽지 못했어요.");
  }
  const one = (sel: string) => root.querySelector(sel);
  const all = (sel: string) => Array.from(root.querySelectorAll(sel));

  setText(one(".oneliner"), content.oneLiner);
  setPhoto(one(".polaroid [data-photo]"), content.coverPhoto);
  setText(one(".polaroid figcaption"), content.coverCaption);

  keywords.forEach((keyword, i) => {
    setText(one(`[data-kw="${i}"]`), keyword);
    setText(one(`[data-kw-mirror="${i}"]`), keyword);
  });
  all(".kw p[data-edit]").forEach((el, i) => setText(el, content.reasons[i] ?? ""));

  for (const button of all("[data-axis] button")) {
    button.classList.toggle("on", (button.textContent ?? "").trim() === content.axis);
  }

  all("[data-month]").forEach((month, i) => {
    const value = content.months[i];
    setText(month.querySelector("[data-edit]"), value?.text ?? "");
    setPhoto(month.querySelector("[data-photo]"), value?.photo ?? null);
  });

  setText(one(".k.keep [data-edit]"), content.keep);
  setText(one(".k.problem [data-edit]"), content.problem);
  setText(one(".k.try [data-edit]"), content.try);
  setText(one(".closing [data-edit]"), content.letter);

  markEmpty(root);
  return `<!doctype html>\n${doc.documentElement.outerHTML}`;
}
