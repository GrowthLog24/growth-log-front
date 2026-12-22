import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import JSZip from "jszip";

/** 압축을 풀었을 때 생기는 폴더 이름. 업데이트할 때 같은 폴더를 덮어쓰도록 버전을 넣지 않습니다. */
export const EXTENSION_FOLDER = "growthlog-knou-publisher";

/**
 * 레포의 `extensions/knou-publisher`를 배포용 zip으로 묶습니다. 개발 문서(README)는 뺍니다.
 *
 * @param {string} [root=process.cwd()] - 프로젝트 루트
 * @returns {Promise<Uint8Array<ArrayBuffer>>} zip 파일 내용
 */
export async function buildKnouExtensionZip(root = process.cwd()): Promise<Uint8Array<ArrayBuffer>> {
  const directory = path.join(root, "extensions", "knou-publisher");
  const zip = new JSZip();
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    if (!entry.isFile() || entry.name.startsWith(".") || entry.name === "README.md") continue;
    zip.file(`${EXTENSION_FOLDER}/${entry.name}`, await readFile(path.join(directory, entry.name)));
  }
  const buffer = await zip.generateAsync({ type: "arraybuffer", compression: "DEFLATE" });
  return new Uint8Array(buffer);
}
