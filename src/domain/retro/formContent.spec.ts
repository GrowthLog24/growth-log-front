import { describe, expect, it } from "vitest";
import {
  RETRO_MONTH_COUNT,
  emptyRetroFormContent,
  hasRetroFormContent,
  restoreRetroFormContent,
  withoutPhotos,
} from "./formContent";

function filled() {
  const content = emptyRetroFormContent();
  content.months[0].text = "새해 목표";
  content.months[3].text = "첫 발표";
  content.months[9].photo = "data:image/jpeg;base64,xx";
  content.keep = "개발 일지";
  content.problem = "일정 과다";
  content.try = "분기 발표";
  return content;
}

describe("hasRetroFormContent", () => {
  it("빈 내용이면 false", () => {
    expect(hasRetroFormContent(emptyRetroFormContent())).toBe(false);
  });

  it("공백만 쓴 칸은 빈 칸으로 본다", () => {
    const content = emptyRetroFormContent();
    content.keep = "   ";
    content.months[2].text = " ";
    expect(hasRetroFormContent(content)).toBe(false);
  });

  it("아무 칸이나 하나만 채워도 true", () => {
    const one = emptyRetroFormContent();
    one.letter = "내년엔 조금 더 깊게";
    expect(hasRetroFormContent(one)).toBe(true);

    const photoOnly = emptyRetroFormContent();
    photoOnly.months[9].photo = "data:image/jpeg;base64,xx";
    expect(hasRetroFormContent(photoOnly)).toBe(true);
  });
});

describe("withoutPhotos", () => {
  it("사진만 빼고 원본은 바꾸지 않는다", () => {
    const content = filled();
    content.coverPhoto = "data:image/jpeg;base64,yy";
    const stripped = withoutPhotos(content);
    expect(stripped.coverPhoto).toBeNull();
    expect(stripped.months[9]).toEqual({ text: "", photo: null });
    expect(stripped.months[0].text).toBe("새해 목표");
    expect(content.coverPhoto).not.toBeNull();
    expect(content.months[9].photo).not.toBeNull();
  });
});

describe("restoreRetroFormContent", () => {
  it("저장한 값을 되살린다", () => {
    const saved = JSON.parse(JSON.stringify(withoutPhotos({ ...filled(), axis: "관계" })));
    expect(restoreRetroFormContent(saved)).toEqual(withoutPhotos({ ...filled(), axis: "관계" }));
  });

  it("깨진 값이면 빈 내용, 모르는 축은 null", () => {
    expect(restoreRetroFormContent(null)).toEqual(emptyRetroFormContent());
    expect(restoreRetroFormContent({ axis: "돈", months: "x" }).axis).toBeNull();
    expect(restoreRetroFormContent({ months: [] }).months).toHaveLength(RETRO_MONTH_COUNT);
  });
});
