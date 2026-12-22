import { NextResponse } from "next/server";
import { AdminPermissionError, requireAdminPermission } from "@/infrastructure/auth/requireAdminPermission";
import { buildKnouExtensionZip } from "@/infrastructure/external/knouExtension/extensionPackage";
import { KNOU_EXTENSION_VERSION } from "@/shared/lib/knouExtension";

/** 확장 폴더를 파일로 읽으므로 Node.js 런타임을 씁니다. 파일은 next.config의 outputFileTracingIncludes로 함께 배포됩니다. */
export const runtime = "nodejs";

/** 방송대 게시 도우미(Chrome 확장) zip 내려받기 — 홍보 권한이 있는 운영진만 */
export async function GET() {
  try {
    await requireAdminPermission("promotion");
  } catch (error) {
    if (error instanceof AdminPermissionError) {
      return NextResponse.json({ error: "홍보 권한이 있는 운영진만 내려받을 수 있습니다." }, { status: 403 });
    }
    throw error;
  }

  return new NextResponse(await buildKnouExtensionZip(), {
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename="growthlog-knou-publisher-v${KNOU_EXTENSION_VERSION}.zip"`,
      "Cache-Control": "private, no-store",
    },
  });
}
