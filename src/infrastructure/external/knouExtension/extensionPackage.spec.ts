import JSZip from "jszip";
import { describe, expect, it } from "vitest";
import { buildKnouExtensionZip, EXTENSION_FOLDER } from "./extensionPackage";

describe("buildKnouExtensionZip", () => {
  it("manifest와 실행에 필요한 파일이 모두 들어 있고 README는 빠짐", async () => {
    const zip = await JSZip.loadAsync(await buildKnouExtensionZip());
    const names = Object.keys(zip.files);
    for (const name of ["manifest.json", "background.js", "knou-runner.js", "knou-page.js", "spike.html", "spike.js"]) {
      expect(names).toContain(`${EXTENSION_FOLDER}/${name}`);
    }
    expect(names).not.toContain(`${EXTENSION_FOLDER}/README.md`);
    const manifest = JSON.parse(await zip.file(`${EXTENSION_FOLDER}/manifest.json`)!.async("string"));
    expect(manifest.manifest_version).toBe(3);
  });
});
