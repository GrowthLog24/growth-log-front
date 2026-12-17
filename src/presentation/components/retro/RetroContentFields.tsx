"use client";

import { useId, useState } from "react";
import {
  RETRO_AXES,
  RETRO_FORM_LIMITS,
  type RetroFormContent,
} from "@/domain/retro/formContent";
import { compressPhoto } from "./htmlPhotos";
import styles from "./retroWrite.module.css";

interface RetroContentFieldsProps {
  content: RetroFormContent;
  onChange: (next: RetroFormContent) => void;
  /** 이유 칸 제목에 보여 줄 키워드 3개 */
  keywords: readonly string[];
}

const MONTH_PLACEHOLDERS = [
  "예) 새해 목표 세우기", "", "예) 그로스로그 5기 OT, 다들 낯가림", "", "", "예) 사이드 프로젝트 배포",
  "예) 그로스톡 첫 발표, 손 떨림", "", "", "예) 러닝 10km 완주", "예) 이직 합격!", "",
];

interface PhotoPickerProps {
  photo: string | null;
  label: string;
  compact?: boolean;
  onPick: (dataUrl: string | null) => void;
  onError: (message: string | null) => void;
}

/** 사진 고르기 버튼 + 미리보기. 고른 사진은 줄여서 data URL로 넘깁니다. */
function PhotoPicker({ photo, label, compact = false, onPick, onError }: PhotoPickerProps) {
  const [busy, setBusy] = useState(false);

  const onFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    onError(null);
    setBusy(true);
    try {
      onPick(await compressPhoto(file));
    } catch {
      onError(`${file.name} 사진은 읽지 못했어요. JPG나 PNG로 바꿔서 다시 골라 주세요.`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={compact ? styles.photoCompact : styles.photoPicker}>
      {photo && (
        // eslint-disable-next-line @next/next/no-img-element
        <img className={styles.photoThumb} src={photo} alt="" />
      )}
      <label className={styles.photoButton}>
        {busy ? "줄이는 중…" : photo ? "바꾸기" : compact ? "＋ 사진" : "＋ 사진 고르기"}
        <input type="file" accept="image/*" className={styles.srOnly} onChange={onFile} disabled={busy} aria-label={label} />
      </label>
      {photo && (
        <button type="button" className={styles.photoRemove} onClick={() => onPick(null)}>빼기</button>
      )}
    </div>
  );
}

/**
 * "폼으로 쓰기" 입력 칸. 회고 양식과 같은 순서(커버 → 키워드 이유 → 월별 장면 → KPT → 내년의 나)입니다.
 * 모든 칸이 선택이고, 채운 칸만 회고에 보입니다.
 */
export function RetroContentFields({ content, onChange, keywords }: RetroContentFieldsProps) {
  const id = useId();
  const [photoError, setPhotoError] = useState<string | null>(null);
  const set = <K extends keyof RetroFormContent>(key: K, value: RetroFormContent[K]) => onChange({ ...content, [key]: value });

  const setMonth = (index: number, patch: Partial<RetroFormContent["months"][number]>) => {
    const months = content.months.map((m, i) => (i === index ? { ...m, ...patch } : m));
    onChange({ ...content, months });
  };

  let filledMonths = 0;
  for (const m of content.months) if (m.text.trim() || m.photo) filledMonths++;

  return (
    <>
      {photoError && <p className={styles.error} role="alert">{photoError}</p>}

      <section className={styles.card}>
        <h3 className={styles.qTitle}>커버 <span className={styles.optional}>선택</span></h3>
        <p className={styles.help}>트리에서 회고를 열면 제일 먼저 보이는 부분이에요. 이걸 보고 누구 회고인지 맞혀요. 아래 칸은 모두 선택이고, 채운 칸만 회고에 보여요.</p>
        <label htmlFor={`${id}-one`} className={styles.subLabel}>올해를 한 문장으로 말하면?</label>
        <input id={`${id}-one`} className={styles.input} value={content.oneLiner} maxLength={RETRO_FORM_LIMITS.oneLiner}
          placeholder="예) 넘어져도 일단 배포는 한 해" onChange={(e) => set("oneLiner", e.target.value)} />
        <span className={styles.subLabel}>올해의 사진 한 장</span>
        <p className={styles.help}>얼굴이 안 나온 사진이 맞히기 더 재밌어요.</p>
        <PhotoPicker photo={content.coverPhoto} label="올해의 사진 고르기" onPick={(p) => set("coverPhoto", p)} onError={setPhotoError} />
        {content.coverPhoto && (
          <input className={styles.input} value={content.coverCaption} maxLength={RETRO_FORM_LIMITS.caption}
            placeholder="사진 한 줄 설명 (예: 한강, 10월 어느 밤)" aria-label="사진 설명" onChange={(e) => set("coverCaption", e.target.value)} />
        )}
      </section>

      <section className={styles.card}>
        <h3 className={styles.qTitle}>키워드를 고른 이유 <span className={styles.optional}>선택</span></h3>
        {keywords.map((keyword, i) => (
          <div key={i} className={styles.reasonRow}>
            <label htmlFor={`${id}-reason-${i}`} className={styles.reasonLabel}>#{keyword.trim() || `키워드 ${i + 1}`}</label>
            <input id={`${id}-reason-${i}`} className={styles.input} value={content.reasons[i]} maxLength={RETRO_FORM_LIMITS.reason}
              placeholder="왜 이 단어인지 한두 줄"
              onChange={(e) => {
                const reasons = [...content.reasons] as RetroFormContent["reasons"];
                reasons[i] = e.target.value;
                set("reasons", reasons);
              }} />
          </div>
        ))}
        <span className={styles.subLabel}>가장 크게 남은 축</span>
        <div className={styles.axisRow} role="radiogroup" aria-label="가장 크게 남은 축">
          {RETRO_AXES.map((axis) => (
            <button key={axis} type="button" role="radio" aria-checked={content.axis === axis}
              className={`${styles.axisChip} ${content.axis === axis ? styles.axisOn : ""}`}
              onClick={() => set("axis", content.axis === axis ? null : axis)}>
              {axis}
            </button>
          ))}
        </div>
      </section>

      <section className={styles.card}>
        <h3 className={styles.qTitle}>
          월별 장면 <span className={styles.optional}>선택</span>
          <span className={styles.counter}>{filledMonths}/12</span>
        </h3>
        <p className={styles.help}>사진첩이나 캘린더를 1월부터 훑으며 기억나는 장면을 한 줄씩. 빈 달은 안 보여요.</p>
        <ol className={styles.monthList}>
          {content.months.map((month, i) => (
            <li key={i} className={styles.monthRow}>
              <label htmlFor={`${id}-m-${i}`} className={styles.monthLabel}>{i + 1}월</label>
              <div className={styles.monthBody}>
                <input id={`${id}-m-${i}`} className={styles.input} value={month.text} maxLength={RETRO_FORM_LIMITS.month}
                  placeholder={MONTH_PLACEHOLDERS[i]} onChange={(e) => setMonth(i, { text: e.target.value })} />
                <PhotoPicker compact photo={month.photo} label={`${i + 1}월 사진 고르기`}
                  onPick={(p) => setMonth(i, { photo: p })} onError={setPhotoError} />
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section className={styles.card}>
        <h3 className={styles.qTitle}>Keep · Problem · Try <span className={styles.optional}>선택</span></h3>
        {([
          ["keep", "Keep", "계속 가져갈 습관이나 성과", "예) 매일 아침 30분 개발 일지"],
          ["problem", "Problem", "에너지를 깎아먹거나 막혔던 지점", "예) 일정을 너무 많이 잡음"],
          ["try", "Try", "내년에 딱 한 번만이라도 해볼 실험", "예) 분기에 한 번 발표해 보기"],
        ] as const).map(([key, title, desc, ph]) => (
          <div key={key} className={styles.kptRow}>
            <label htmlFor={`${id}-${key}`} className={styles.subLabel}><b className={styles[`kpt_${key}`]}>{title}</b> {desc}</label>
            <textarea id={`${id}-${key}`} className={`${styles.input} ${styles.textarea}`} rows={3} value={content[key]}
              maxLength={RETRO_FORM_LIMITS.kpt} placeholder={ph} onChange={(e) => set(key, e.target.value)} />
          </div>
        ))}
      </section>

      <section className={styles.card}>
        <label htmlFor={`${id}-letter`} className={styles.qTitle}>2027년의 나에게 <span className={styles.optional}>선택</span></label>
        <input id={`${id}-letter`} className={styles.input} value={content.letter} maxLength={RETRO_FORM_LIMITS.letter}
          placeholder="예) 내년엔 조금 덜 바쁘고, 조금 더 깊게." onChange={(e) => set("letter", e.target.value)} />
      </section>
    </>
  );
}
