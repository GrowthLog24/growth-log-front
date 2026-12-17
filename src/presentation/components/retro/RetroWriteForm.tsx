"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import {
  RETRO_GUIDE_STEPS,
  RETRO_HTML_MAX_BYTES,
  RETRO_KEYWORD_EXAMPLES,
  RETRO_KEYWORD_MAX_LENGTH,
  RETRO_NAME_MAX_LENGTH,
} from "@/domain/retro/questions";
import { isOrnamentKind, ORNAMENT_KINDS, ORNAMENT_LABELS, type OrnamentKind } from "@/domain/retro/ornaments";
import { formatBytes } from "@/domain/retro/rules";
import {
  emptyRetroFormContent,
  hasRetroFormContent,
  restoreRetroFormContent,
  withoutPhotos,
  type RetroFormContent,
} from "@/domain/retro/formContent";
import { buildRetroHtml, RETRO_TEMPLATE_URL } from "./buildRetroHtml";
import { isDeadlinePassed } from "@/domain/retro/admin";
import { formatKstDeadline } from "@/domain/retro/time";
import type { RetroPublicStatus } from "@/app/reflection/status";
import { RetroContentFields } from "./RetroContentFields";
import { embedLocalImages, findLocalImageNames, findTemplateKeywords } from "./htmlPhotos";
import { OrnamentShape } from "./OrnamentShape";
import styles from "./retroWrite.module.css";

const DRAFT_KEY = "growthlog-retro-2026-draft-v5";

const PICKER_COLORS: Record<OrnamentKind, string> = {
  ball: "#B23A48",
  gift: "#E3C27A",
  heart: "#B23A48",
  ginger: "#B5652B",
  star: "#F3DFA8",
  candy: "#B23A48",
  bell: "#E3C27A",
  gem: "#FFFBEF",
};

type Status = { kind: "idle" } | { kind: "sending" } | { kind: "error"; message: string } | { kind: "done"; replaced: boolean };
/** 올리는 방식: HTML 파일 올리기(기본) / 폼에 바로 쓰기 */
type Mode = "form" | "html";
type Draft = { mode: Mode; name: string; keywords: string[]; ornament: OrnamentKind | null; content: RetroFormContent };
/** 올릴 HTML. missing: HTML이 가리키는데 아직 같이 안 올린 사진 파일 이름 */
type HtmlFile = { name: string; html: string; bytes: number; missing: string[] };

function readDraft(): Draft {
  try {
    const raw = localStorage.getItem(DRAFT_KEY);
    if (raw) {
      const draft = JSON.parse(raw) as Partial<Record<keyof Draft, unknown>>;
      return {
        mode: draft.mode === "form" ? "form" : "html",
        name: typeof draft.name === "string" ? draft.name : "",
        keywords: Array.isArray(draft.keywords) && draft.keywords.length === 3 ? draft.keywords.map(String) : ["", "", ""],
        ornament: isOrnamentKind(draft.ornament) ? draft.ornament : null,
        content: restoreRetroFormContent(draft.content),
      };
    }
  } catch {
    // 임시 저장이 깨졌으면 무시
  }
  return { mode: "html", name: "", keywords: ["", "", ""], ornament: null, content: emptyRetroFormContent() };
}

const cleanKeyword = (k: string) => k.trim().replace(/^#+\s*/, "");

const noopSubscribe = () => () => {};
const byteSize = (text: string) => new Blob([text]).size;

/**
 * 회고 제출 페이지. "30분 회고"는 이런 방식도 있다는 제안으로만 보여 주고, 두 가지 방식으로 회고를 받습니다.
 * - HTML 파일 올리기(기본): 직접 만들었거나 양식으로 쓴 HTML 파일을 올림
 * - 폼으로 쓰기: 칸만 채우면 브라우저가 회고 양식 HTML에 넣어 만들어 올림
 * 어느 쪽이든 서버에는 HTML + 이름 + 키워드 3개로 저장되고, 이름은 트리에 나오지 않습니다.
 */
export function RetroWriteForm({ status: publicStatus }: { status: RetroPublicStatus }) {
  const isClient = useSyncExternalStore(noopSubscribe, () => true, () => false);
  if (!isClient) return null;
  return <RetroWriteFormInner initial={readDraft()} publicStatus={publicStatus} />;
}

function RetroWriteFormInner({ initial, publicStatus }: { initial: Draft; publicStatus: RetroPublicStatus }) {
  // 마감 여부는 화면을 연 시점 기준. 실제 제출 가능 여부는 서버가 다시 확인함
  const [closed] = useState(() => !publicStatus.accepting || isDeadlinePassed(publicStatus.deadline, Date.now()));
  const formId = useId();
  const [mode, setMode] = useState<Mode>(initial.mode);
  const [content, setContent] = useState<RetroFormContent>(initial.content);
  const [preview, setPreview] = useState<{ html: string; bytes: number } | null>(null);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const templateRef = useRef<Promise<string> | null>(null);
  const [name, setName] = useState(initial.name);
  const [keywords, setKeywords] = useState<string[]>(initial.keywords);
  const [ornament, setOrnament] = useState<OrnamentKind | null>(initial.ornament);
  const [file, setFile] = useState<HtmlFile | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [embedding, setEmbedding] = useState(false);
  const [code, setCode] = useState("");
  const [status, setStatus] = useState<Status>({ kind: "idle" });

  useEffect(() => {
    if (status.kind === "done") return;
    const draft: Draft = { mode, name, keywords, ornament, content: withoutPhotos(content) };
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
    } catch {
      // 임시 저장 공간이 없으면 넘어감
    }
  }, [mode, name, keywords, ornament, content, status.kind]);

  /** 폼 내용으로 회고 HTML을 만듭니다. 양식은 한 번만 내려받습니다. */
  const buildFromForm = async (): Promise<string> => {
    templateRef.current ??= fetch(RETRO_TEMPLATE_URL).then((res) => {
      if (!res.ok) throw new Error("template");
      return res.text();
    });
    try {
      return buildRetroHtml(await templateRef.current, keywords.map(cleanKeyword), content);
    } catch (error) {
      templateRef.current = null;
      throw error;
    }
  };

  const onPreview = async () => {
    setPreviewError(null);
    try {
      const html = await buildFromForm();
      setPreview({ html, bytes: byteSize(html) });
    } catch {
      setPreviewError("미리보기를 만들지 못했어요. 잠시 뒤 다시 눌러 주세요.");
    }
  };

  const onFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const picked = e.target.files?.[0];
    setFile(null);
    setFileError(null);
    if (!picked) return;
    if (!/\.html?$/i.test(picked.name)) {
      setFileError(".html 파일만 올릴 수 있어요.");
      return;
    }
    if (picked.size > RETRO_HTML_MAX_BYTES) {
      setFileError(`파일이 ${formatBytes(picked.size)}예요. ${formatBytes(RETRO_HTML_MAX_BYTES)}까지 올릴 수 있어요. 사진을 몇 장 빼 주세요.`);
      return;
    }
    const html = await picked.text();
    // 양식에서 만든 파일이면 키워드 3개를 그대로 가져옴
    const found = findTemplateKeywords(html);
    if (found.length === keywords.length) {
      setKeywords(found.map((k) => k.slice(0, RETRO_KEYWORD_MAX_LENGTH)));
    }
    setFile({ name: picked.name, html, bytes: byteSize(html), missing: findLocalImageNames(html) });
  };

  const onPhotos = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const photos = Array.from(e.target.files ?? []);
    e.target.value = "";
    if (!file || photos.length === 0) return;
    setFileError(null);
    setEmbedding(true);
    try {
      const result = await embedLocalImages(file.html, photos);
      const bytes = byteSize(result.html);
      if (bytes > RETRO_HTML_MAX_BYTES) {
        setFileError(`사진을 넣으니 ${formatBytes(bytes)}가 됐어요. ${formatBytes(RETRO_HTML_MAX_BYTES)}까지 올릴 수 있어서 사진을 몇 장 빼 주세요.`);
        return;
      }
      setFile({ ...file, html: result.html, bytes, missing: result.missing });
      if (result.failed.length > 0) {
        setFileError(`이 사진은 읽지 못했어요: ${result.failed.join(", ")} — JPG나 PNG로 바꿔서 다시 골라 주세요.`);
      }
    } finally {
      setEmbedding(false);
    }
  };

  const formEmpty = mode === "form" && !hasRetroFormContent(content);
  const bodyReady = mode === "form" ? !formEmpty : file !== null && file.missing.length === 0;
  const ready = bodyReady && name.trim() !== "" && keywords.every((k) => cleanKeyword(k)) && code.trim() !== "";

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus({ kind: "sending" });
    let html: string;
    try {
      if (mode === "form") {
        html = await buildFromForm();
      } else if (file) {
        html = file.html;
      } else {
        return;
      }
    } catch {
      setStatus({ kind: "error", message: "회고를 만들지 못했어요. 잠시 뒤 다시 시도해 주세요." });
      return;
    }
    const bytes = byteSize(html);
    if (bytes > RETRO_HTML_MAX_BYTES) {
      setStatus({ kind: "error", message: `회고가 ${formatBytes(bytes)}예요. ${formatBytes(RETRO_HTML_MAX_BYTES)}까지 올릴 수 있어서 사진을 몇 장 빼 주세요.` });
      return;
    }
    try {
      const res = await fetch("/api/reflection", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code, name, html, keywords, ornament }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string; replaced?: boolean };
      if (!res.ok) {
        setStatus({ kind: "error", message: data.error ?? "제출하지 못했어요. 잠시 뒤 다시 시도해 주세요." });
        return;
      }
      localStorage.removeItem(DRAFT_KEY);
      setStatus({ kind: "done", replaced: data.replaced === true });
      window.scrollTo({ top: 0 });
    } catch {
      setStatus({ kind: "error", message: "인터넷 연결을 확인하고 다시 시도해 주세요." });
    }
  };

  if (status.kind === "done") {
    const shown = ornament ?? "star";
    return (
      <div className={styles.done}>
        <div className={styles.doneOrnament}><OrnamentShape kind={shown} color={PICKER_COLORS[shown]} /></div>
        <h1 className={styles.doneTitle}>{status.replaced ? "새 회고로 바꿔 달았어요!" : "트리에 달았어요!"}</h1>
        <p className={styles.doneText}>
          송년회 날 트리에서 이 회고가 뽑히면, 다 같이 누구 회고인지 맞혀 볼 거예요.<br />
          고치고 싶으면 같은 이름으로 다시 올리면 돼요.
        </p>
        <Link className={styles.primary} href="/reflection">회고 트리 보러 가기</Link>
      </div>
    );
  }

  return (
    <form className={styles.form} onSubmit={onSubmit}>
      <header className={styles.header}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className={styles.logo} src="/images/reflection/logo-wordmark-white.png" alt="GROWTH LOG" />
        <span className={styles.tag}>2026 그로스로그 송년회 · 12.19 SAT</span>
        <h1 className={styles.title}>나의 2026 회고,<br />트리에 달아 주세요</h1>
        {publicStatus.deadline && !closed && (
          <p className={styles.deadline}>회고 마감 <b>{formatKstDeadline(publicStatus.deadline)}</b> (한국 시간)</p>
        )}
        {closed && (
          <p className={`${styles.deadline} ${styles.deadlineClosed}`}>회고 제출이 마감됐어요. 꼭 내야 한다면 운영진에게 말해 주세요.</p>
        )}
        <div className={styles.intro}>
          <p>올해 회고를 HTML 파일로 만들어 올려 주세요. 형식은 자유예요. 쓰는 방법이 막막하면 아래 방식을 참고하거나, 이 페이지에서 칸만 채워도 돼요. 올린 회고는 송년회 트리에 오너먼트 하나로 달려요.</p>
          <p>송년회 날 트리에서 회고를 하나씩 뽑아 <strong>누구 회고인지 맞혀 보고</strong>, 뽑힌 사람이 이야기를 나눠요.
            이름은 운영진만 보고 트리에는 나오지 않아요. 파일 안에도 이름처럼 바로 티 나는 건 빼 주세요.</p>
        </div>
      </header>

      <section aria-labelledby={`${formId}-guide`} className={styles.guide}>
        <h2 id={`${formId}-guide`} className={styles.sectionTitle}>이런 방식은 어때요? <span>30분 회고 · 참고용</span></h2>
        <p className={styles.help}>꼭 따라야 하는 건 아니에요. 원하는 방식으로 자유롭게 써도 돼요.</p>
        <ol className={styles.steps}>
          {RETRO_GUIDE_STEPS.map((s) => (
            <li key={s.no} className={styles.step}>
              <div className={styles.stepHead}>
                <span className={styles.stepNo}>{s.no}</span>
                <b>{s.title}</b>
                <span className={styles.minutes}>{s.minutes}분</span>
              </div>
              <p className={styles.help}>{s.body}</p>
              <ul className={styles.examples}>
                {s.examples.map((ex) => <li key={ex}>{ex}</li>)}
              </ul>
            </li>
          ))}
        </ol>
      </section>

      <h2 className={styles.sectionTitle}>회고 올리기</h2>

      <div className={styles.modeTabs} role="radiogroup" aria-label="올리는 방식">
        <button type="button" role="radio" aria-checked={mode === "html"} className={`${styles.modeTab} ${mode === "html" ? styles.modeOn : ""}`} onClick={() => setMode("html")}>
          <b>HTML 파일 올리기</b>
          <span>양식으로 썼거나 직접 만든 HTML이 있어요</span>
        </button>
        <button type="button" role="radio" aria-checked={mode === "form"} className={`${styles.modeTab} ${mode === "form" ? styles.modeOn : ""}`} onClick={() => setMode("form")}>
          <b>여기서 바로 쓰기</b>
          <span>칸만 채우면 회고 페이지로 만들어 드려요</span>
        </button>
      </div>

      <section className={styles.card}>
        <label htmlFor={`${formId}-name`} className={styles.qTitle}>이름 <span className={styles.required}>필수</span></label>
        <p className={styles.help}>트리에는 나오지 않아요. 같은 이름으로 다시 올리면 이전 회고가 새 걸로 바뀌어요.</p>
        <input
          id={`${formId}-name`}
          className={styles.input}
          value={name}
          required
          maxLength={RETRO_NAME_MAX_LENGTH}
          autoComplete="name"
          onChange={(e) => setName(e.target.value)}
        />
      </section>

      <fieldset className={`${styles.card} ${styles.fieldset}`}>
        <legend className={styles.qTitle}>올해의 키워드 3개 <span className={styles.required}>필수</span></legend>
        <p className={styles.help}>올해를 설명하는 단어 3개예요. 트리에서 회고를 열기 전에 이 키워드가 먼저 보여요.</p>
        <div className={styles.keywordRow}>
          {keywords.map((k, i) => (
            <div key={i} className={styles.keywordBox}>
              <span className={styles.hash} aria-hidden="true">#</span>
              <input
                aria-label={`키워드 ${i + 1}`}
                className={styles.keywordInput}
                value={k}
                maxLength={RETRO_KEYWORD_MAX_LENGTH}
                placeholder={RETRO_KEYWORD_EXAMPLES[i]}
                onChange={(e) => {
                  const next = [...keywords];
                  next[i] = e.target.value;
                  setKeywords(next);
                }}
              />
            </div>
          ))}
        </div>
      </fieldset>

      {mode === "form" ? (
        <>
          <RetroContentFields content={content} onChange={setContent} keywords={keywords} />
          <section className={styles.card}>
            <div className={styles.previewBar}>
              <p className={styles.help}>트리에서 어떻게 보일지 미리 볼 수 있어요. 내용을 고쳤으면 다시 눌러 주세요.</p>
              <button type="button" className={styles.secondary} onClick={onPreview}>미리보기</button>
            </div>
            {previewError && <p className={styles.error} role="alert">{previewError}</p>}
            {preview && (
              <div className={styles.preview}>
                <p className={styles.previewHead}>미리보기 · {formatBytes(preview.bytes)}</p>
                <iframe className={styles.previewFrame} title="회고 미리보기" sandbox="allow-scripts" srcDoc={preview.html} />
              </div>
            )}
          </section>
        </>
      ) : (
        <>
          <div className={styles.templateBox}>
            <div>
              <b>양식 파일이 필요하면</b>
              <p className={styles.help}>
                내려받은 파일을 크롬이나 사파리로 열면 바로 글을 쓰고 사진을 넣을 수 있어요(사진은 알아서 줄여 줘요).
                다 쓰면 [HTML로 저장]을 눌러 저장한 파일을 아래에 올려 주세요. 디자인을 직접 고치거나 새로 만들어도 돼요.
              </p>
            </div>
            <a className={styles.secondary} href={RETRO_TEMPLATE_URL} download="2026-회고-양식.html">양식 내려받기</a>
          </div>
          <section className={styles.card}>
            <label htmlFor={`${formId}-file`} className={styles.qTitle}>회고 HTML 파일 <span className={styles.required}>필수</span></label>
            <p className={styles.help}>
              양식에서 [HTML로 저장]한 파일을 그대로 올리면 돼요. 직접 만든 HTML이면 CSS는 파일 안에 넣어 주세요. {formatBytes(RETRO_HTML_MAX_BYTES)}까지.
            </p>
            <input id={`${formId}-file`} className={styles.file} type="file" accept=".html,.htm,text/html" onChange={onFile} />
            {fileError && <p className={styles.error} role="alert">{fileError}</p>}
            {file && (
              <div className={styles.preview}>
                {file.missing.length > 0 && (
                  <div className={styles.photoNeed}>
                    <p>
                      HTML에 넣은 사진 {file.missing.length}장이 아직 없어요: <b>{file.missing.join(", ")}</b>
                      <br />같은 이름의 사진 파일을 골라 주면 줄여서 HTML 안에 넣어 드려요.
                    </p>
                    <label className={styles.secondary}>
                      {embedding ? "사진 넣는 중…" : "사진 파일 고르기"}
                      <input type="file" accept="image/*" multiple className={styles.srOnly} onChange={onPhotos} disabled={embedding} />
                    </label>
                  </div>
                )}
                <p className={styles.previewHead}>미리보기 · {file.name} · {formatBytes(file.bytes)}</p>
                {/* allow-same-origin 없이 열어서 파일 안 스크립트가 이 페이지에 손대지 못하게 함 */}
                <iframe className={styles.previewFrame} title="올린 회고 미리보기" sandbox="allow-scripts" srcDoc={file.html} />
              </div>
            )}
          </section>
        </>
      )}

      <fieldset className={`${styles.card} ${styles.fieldset}`}>
        <legend className={styles.qTitle}>어떤 오너먼트로 달까요? <span className={styles.optional}>선택</span></legend>
        <p className={styles.help}>고르지 않으면 트리가 알아서 정해요.</p>
        <div className={styles.picker}>
          {ORNAMENT_KINDS.map((kind) => (
            <label key={kind} className={`${styles.pickItem} ${ornament === kind ? styles.picked : ""}`}>
              <input type="radio" name={`${formId}-ornament`} value={kind} checked={ornament === kind} onChange={() => setOrnament(kind)} className={styles.srOnly} />
              <span className={styles.pickShape}><OrnamentShape kind={kind} color={PICKER_COLORS[kind]} /></span>
              <span className={styles.pickLabel}>{ORNAMENT_LABELS[kind]}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <section className={styles.submitBox}>
        <label htmlFor={`${formId}-code`} className={styles.qTitle}>제출 코드</label>
        <p className={styles.help}>운영진이 단톡방에 올린 코드를 적어 주세요.</p>
        <input id={`${formId}-code`} className={styles.input} value={code} required autoComplete="off" onChange={(e) => setCode(e.target.value)} />
        {formEmpty && <p className={styles.help}>회고 내용을 한 칸 이상 채워 주세요.</p>}
        {status.kind === "error" && <p className={styles.error} role="alert">{status.message}</p>}
        <button type="submit" className={styles.primary} disabled={closed || !ready || status.kind === "sending"}>
          {status.kind === "sending" ? "다는 중…" : "트리에 달기"}
        </button>
      </section>

      <Link href="/reflection" className={styles.textLink}>트리 먼저 구경하기</Link>
    </form>
  );
}
