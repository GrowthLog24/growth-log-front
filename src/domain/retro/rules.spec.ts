import { describe, expect, it } from "vitest";
import { assignTreeSlots, formatBytes, isValidDownloadToken, isValidSubmitCode, retroDownloadFileName, retroDownloadHeaders, numberRetros, parseRetroInput, retroHtmlHeaders, retroNameKey, splitIntoChunks, utf8ByteLength } from "./rules";
import { RETRO_HTML_MAX_BYTES, RETRO_KEYWORD_MAX_LENGTH, RETRO_NAME_MAX_LENGTH } from "./questions";
import { defaultOrnamentKind, isOrnamentKind } from "./ornaments";

const html = "<!doctype html><html><body><h1>나의 2026</h1></body></html>";
const valid = { name: "김그로", html, keywords: ["버티기", "첫 배포", "러닝"] };

describe("parseRetroInput", () => {
  it("올바른 입력은 통과하고 키워드 공백과 #을 지운다", () => {
    const result = parseRetroInput({ ...valid, keywords: [" #버티기 ", "## 첫 배포", "러닝"], ornament: "star" });
    expect(result).toEqual({ ok: true, value: { ...valid, ornament: "star" } });
  });

  it("이름이 없거나 비어 있으면 실패", () => {
    expect(parseRetroInput({ html, keywords: valid.keywords }).ok).toBe(false);
    expect(parseRetroInput({ ...valid, name: "   " }).ok).toBe(false);
    expect(parseRetroInput({ ...valid, name: 3 }).ok).toBe(false);
  });

  it("이름 앞뒤 공백을 지우고 연속 공백은 하나로 만든다", () => {
    const result = parseRetroInput({ ...valid, name: "  김   그로 " });
    expect(result.ok && result.value.name).toBe("김 그로");
  });

  it("이름 길이 상한 경계", () => {
    const at = "가".repeat(RETRO_NAME_MAX_LENGTH);
    expect(parseRetroInput({ ...valid, name: at }).ok).toBe(true);
    expect(parseRetroInput({ ...valid, name: at + "가" }).ok).toBe(false);
  });

  it("HTML이 없거나 비어 있으면 실패", () => {
    expect(parseRetroInput({ name: valid.name, keywords: valid.keywords }).ok).toBe(false);
    expect(parseRetroInput({ ...valid, html: "   " }).ok).toBe(false);
  });

  it("태그가 없는 글은 실패", () => {
    expect(parseRetroInput({ ...valid, html: "그냥 글" }).ok).toBe(false);
  });

  it("HTML 크기 상한 경계 (한글은 3바이트)", () => {
    const pad = (bytes: number) => html + "a".repeat(bytes - utf8ByteLength(html));
    expect(parseRetroInput({ ...valid, html: pad(RETRO_HTML_MAX_BYTES) }).ok).toBe(true);
    expect(parseRetroInput({ ...valid, html: pad(RETRO_HTML_MAX_BYTES + 1) }).ok).toBe(false);
    expect(utf8ByteLength("가")).toBe(3);
  });

  it("키워드는 정확히 3개, 모두 채워야 한다", () => {
    expect(parseRetroInput({ ...valid, keywords: ["a", "b"] }).ok).toBe(false);
    expect(parseRetroInput({ ...valid, keywords: ["a", "b", "c", "d"] }).ok).toBe(false);
    expect(parseRetroInput({ ...valid, keywords: ["a", " # ", "c"] }).ok).toBe(false);
    expect(parseRetroInput({ ...valid, keywords: ["a", 1, "c"] }).ok).toBe(false);
  });

  it("키워드 길이 상한 경계", () => {
    const at = "가".repeat(RETRO_KEYWORD_MAX_LENGTH);
    expect(parseRetroInput({ ...valid, keywords: [at, "b", "c"] }).ok).toBe(true);
    expect(parseRetroInput({ ...valid, keywords: [at + "가", "b", "c"] }).ok).toBe(false);
  });

  it("본문이 객체가 아니면 실패", () => {
    expect(parseRetroInput(null).ok).toBe(false);
    expect(parseRetroInput([]).ok).toBe(false);
  });

  it("오너먼트 모양이 목록에 없으면 실패", () => {
    expect(parseRetroInput({ ...valid, ornament: "rocket" }).ok).toBe(false);
  });
});

describe("splitIntoChunks", () => {
  it("정해진 길이로 나누고 이어 붙이면 원래 글이 된다", () => {
    expect(splitIntoChunks("abcde", 2)).toEqual(["ab", "cd", "e"]);
    const text = "가나다".repeat(1000);
    expect(splitIntoChunks(text, 7).join("")).toBe(text);
  });

  it("빈 글은 빈 배열", () => {
    expect(splitIntoChunks("", 5)).toEqual([]);
  });

  it("서로게이트 쌍(이모지)은 쪼개지 않는다", () => {
    const chunks = splitIntoChunks("a🎄b", 2);
    expect(chunks).toEqual(["a", "🎄", "b"]);
  });

  it("size가 2보다 작으면 에러", () => {
    expect(() => splitIntoChunks("abc", 1)).toThrow();
  });
});

describe("formatBytes", () => {
  it("1MB 이상은 MB, 그 아래는 KB", () => {
    expect(formatBytes(3.5 * 1024 * 1024)).toBe("3.5MB");
    expect(formatBytes(1500)).toBe("2KB");
  });
});

describe("retroNameKey", () => {
  it("공백을 모두 지우고 소문자로 바꾼다", () => {
    expect(retroNameKey(" 김 그로 ")).toBe("김그로");
    expect(retroNameKey("Growth Log")).toBe(retroNameKey("growthlog"));
  });
});

describe("numberRetros", () => {
  it("shuffleKey 순서로 1부터 번호를 매기고 원본은 그대로 둔다", () => {
    const input = [
      { id: "b", shuffleKey: 0.9 },
      { id: "a", shuffleKey: 0.1 },
      { id: "c", shuffleKey: 0.5 },
    ];
    const copy = structuredClone(input);
    expect(numberRetros(input).map((r) => [r.id, r.no])).toEqual([["a", 1], ["c", 2], ["b", 3]]);
    expect(input).toEqual(copy);
  });

  it("빈 배열", () => {
    expect(numberRetros([])).toEqual([]);
  });

  it("shuffleKey가 같으면 id 순서", () => {
    const result = numberRetros([{ id: "y", shuffleKey: 0.3 }, { id: "x", shuffleKey: 0.3 }]);
    expect(result.map((r) => r.id)).toEqual(["x", "y"]);
  });
});

describe("isValidSubmitCode", () => {
  it("대소문자·앞뒤 공백을 무시하고 비교", () => {
    expect(isValidSubmitCode(" Growth ", "growth")).toBe(true);
    expect(isValidSubmitCode("nope", "growth")).toBe(false);
  });

  it("서버 코드가 없으면 항상 거부", () => {
    expect(isValidSubmitCode("growth", undefined)).toBe(false);
    expect(isValidSubmitCode("", "")).toBe(false);
  });
});

describe("retroHtmlHeaders", () => {
  it("CSP sandbox에 allow-same-origin이 없어야 한다", () => {
    const csp = retroHtmlHeaders()["Content-Security-Policy"];
    expect(csp).toMatch(/^sandbox /);
    expect(csp).not.toContain("allow-same-origin");
  });
});

describe("ornaments", () => {
  it("기본 모양은 항상 목록 안의 값", () => {
    for (let i = 0; i < 50; i++) expect(isOrnamentKind(defaultOrnamentKind(i))).toBe(true);
  });
});

describe("assignTreeSlots", () => {
  it("처음 제출한 순서대로 자리를 줌", () => {
    const slots = assignTreeSlots([
      { id: "b", submittedAt: "2026-12-18T02:00:00.000Z" },
      { id: "a", submittedAt: "2026-12-18T01:00:00.000Z" },
      { id: "c", submittedAt: "2026-12-18T03:00:00.000Z" },
    ]);
    expect([slots.get("a"), slots.get("b"), slots.get("c")]).toEqual([0, 1, 2]);
  });

  it("새 회고가 들어와도 기존 자리는 그대로", () => {
    const before = [
      { id: "a", submittedAt: "2026-12-18T01:00:00.000Z" },
      { id: "b", submittedAt: "2026-12-18T02:00:00.000Z" },
    ];
    const after = assignTreeSlots([...before, { id: "0new", submittedAt: "2026-12-19T09:00:00.000Z" }]);
    expect(after.get("a")).toBe(0);
    expect(after.get("b")).toBe(1);
    expect(after.get("0new")).toBe(2);
  });

  it("제출 시각이 없으면 맨 뒤, 같으면 id 순서", () => {
    const slots = assignTreeSlots([
      { id: "z", submittedAt: null },
      { id: "y", submittedAt: "2026-12-18T01:00:00.000Z" },
      { id: "x", submittedAt: "2026-12-18T01:00:00.000Z" },
    ]);
    expect([slots.get("x"), slots.get("y"), slots.get("z")]).toEqual([0, 1, 2]);
  });
});

describe("isValidDownloadToken", () => {
  it("base64url 32자만 통과", () => {
    expect(isValidDownloadToken("Ab0_-".padEnd(32, "x"))).toBe(true);
    expect(isValidDownloadToken("x".repeat(31))).toBe(false);
    expect(isValidDownloadToken("x".repeat(33))).toBe(false);
    expect(isValidDownloadToken("x".repeat(31) + "/")).toBe(false);
    expect(isValidDownloadToken(undefined)).toBe(false);
  });
});

describe("retroDownloadFileName", () => {
  it("이름을 넣고 파일 이름에 못 쓰는 글자는 뺀다", () => {
    expect(retroDownloadFileName("김그로")).toBe("2026-회고-김그로.html");
    expect(retroDownloadFileName(' 김/그:로*"  ')).toBe("2026-회고-김그로.html");
  });

  it("이름이 비면 회고만", () => {
    expect(retroDownloadFileName("  ")).toBe("2026-회고.html");
  });
});

describe("retroDownloadHeaders", () => {
  it("원문 보안 헤더를 유지하고 한글 파일 이름을 첨부로 붙인다", () => {
    const headers = retroDownloadHeaders("김그로");
    expect(headers["Content-Security-Policy"]).toBe(retroHtmlHeaders()["Content-Security-Policy"]);
    expect(headers["Content-Disposition"]).toContain("attachment;");
    expect(headers["Content-Disposition"]).toContain(`filename*=UTF-8''${encodeURIComponent("2026-회고-김그로.html")}`);
  });
});
