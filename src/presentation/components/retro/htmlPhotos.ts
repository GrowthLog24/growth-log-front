/**
 * 회고 HTML 안 사진 처리 (브라우저 전용)
 *
 * 멤버가 만든 HTML이 `<img src="사진.jpg">`처럼 내 컴퓨터 파일을 가리키면 올린 뒤 깨지므로,
 * 같이 고른 사진 파일을 줄여서 HTML 안(data URL)에 넣어 파일 하나로 만듭니다.
 */

const PHOTO_MAX_SIDE = 1280;
const PHOTO_QUALITY = 0.8;

/** 바깥 주소나 이미 넣은 사진이 아닌, 내 컴퓨터 파일을 가리키는 src인지 */
function isLocalSrc(src: string): boolean {
  return src.trim() !== "" && !/^(https?:|data:|blob:|\/\/)/i.test(src.trim());
}

/** 경로에서 파일 이름만 꺼냅니다. ("./img/a%20b.jpg" → "a b.jpg") */
function baseName(src: string): string {
  const name = src.split(/[?#]/)[0].split(/[\\/]/).pop() ?? "";
  try {
    return decodeURIComponent(name);
  } catch {
    return name;
  }
}

/**
 * HTML이 가리키는 내 컴퓨터 사진 파일 이름을 찾습니다.
 *
 * @param {string} html - HTML 문서
 * @returns {string[]} 파일 이름 (중복 없음)
 */
export function findLocalImageNames(html: string): string[] {
  const doc = new DOMParser().parseFromString(html, "text/html");
  const names = new Set<string>();
  for (const img of Array.from(doc.querySelectorAll("img[src]"))) {
    const src = img.getAttribute("src") ?? "";
    if (isLocalSrc(src)) names.add(baseName(src));
  }
  return [...names];
}

/**
 * 양식에서 `data-retro-keyword`로 표시한 키워드를 꺼냅니다.
 *
 * @param {string} html - HTML 문서
 * @returns {string[]} 비어 있지 않은 키워드 (# 앞머리 제거)
 */
export function findTemplateKeywords(html: string): string[] {
  const doc = new DOMParser().parseFromString(html, "text/html");
  const result: string[] = [];
  for (const el of Array.from(doc.querySelectorAll("[data-retro-keyword]"))) {
    const text = (el.textContent ?? "").trim().replace(/^#+\s*/, "");
    if (text) result.push(text);
  }
  return result;
}

/**
 * 사진 파일을 긴 변 1280px JPEG data URL로 줄입니다.
 *
 * @param {File} file - 사진 파일
 * @returns {Promise<string>} data URL
 * @throws {Error} 브라우저가 읽지 못하는 형식인 경우
 */
export function compressPhoto(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, PHOTO_MAX_SIDE / Math.max(img.naturalWidth, img.naturalHeight));
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(img.naturalWidth * scale);
      canvas.height = Math.round(img.naturalHeight * scale);
      const ctx = canvas.getContext("2d");
      URL.revokeObjectURL(url);
      if (!ctx) {
        reject(new Error("canvas unavailable"));
        return;
      }
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      resolve(canvas.toDataURL("image/jpeg", PHOTO_QUALITY));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error(`이미지를 읽지 못했어요: ${file.name}`));
    };
    img.src = url;
  });
}

/**
 * HTML의 내 컴퓨터 사진 주소를 같이 고른 사진 파일(줄인 것)로 바꿉니다.
 *
 * @param {string} html - HTML 문서
 * @param {readonly File[]} files - 같이 고른 사진 파일
 * @returns {Promise<{ html: string; missing: string[]; failed: string[] }>}
 *   바꾼 HTML, 아직 못 찾은 파일 이름, 읽지 못한 파일 이름
 */
export async function embedLocalImages(
  html: string,
  files: readonly File[],
): Promise<{ html: string; missing: string[]; failed: string[] }> {
  const byName = new Map<string, File>();
  for (const file of files) byName.set(file.name.normalize("NFC"), file);

  const doc = new DOMParser().parseFromString(html, "text/html");
  const cache = new Map<string, string>();
  const missing = new Set<string>();
  const failed = new Set<string>();

  for (const img of Array.from(doc.querySelectorAll("img[src]"))) {
    const src = img.getAttribute("src") ?? "";
    if (!isLocalSrc(src)) continue;
    const name = baseName(src).normalize("NFC");
    const file = byName.get(name);
    if (!file) {
      missing.add(name);
      continue;
    }
    if (!cache.has(name)) {
      try {
        cache.set(name, await compressPhoto(file));
      } catch {
        failed.add(name);
        continue;
      }
    }
    img.setAttribute("src", cache.get(name) ?? "");
  }

  const doctype = /^\s*<!doctype/i.test(html) ? "<!doctype html>\n" : "";
  return { html: doctype + doc.documentElement.outerHTML, missing: [...missing], failed: [...failed] };
}
