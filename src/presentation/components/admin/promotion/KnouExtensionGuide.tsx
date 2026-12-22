import type { ReactNode } from "react";
import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { KNOU_EXTENSION_VERSION } from "@/shared/lib/knouExtension";

const FEATURES = [
  "고른 게시판을 하나씩 열어 분류·말머리·제목·본문을 채웁니다.",
  "‘등록까지 자동으로’를 켜면 저장까지 하고, 끄면 채우기만 합니다.",
  "등록된 글의 링크·날짜·조회수를 게시 기록에 남깁니다.",
  "1페이지에 그로스로그 글이 있는지와 최신 조회수를 확인합니다.",
];

const INSTALL_STEPS = [
  "위 버튼으로 파일을 내려받아 압축을 풉니다.",
  "growthlog-knou-publisher 폴더를 지우지 않을 곳(예: 문서)으로 옮깁니다. 폴더가 없어지면 확장도 멈춥니다.",
  "Chrome 주소창에 chrome://extensions 를 입력해 엽니다.",
  "오른쪽 위 ‘개발자 모드’를 켭니다.",
  "‘압축해제된 확장 프로그램을 로드합니다’를 누르고 그 폴더를 고릅니다.",
  "이 화면을 새로고침해 ‘방송대 게시 도우미 연결됨’이 뜨는지 봅니다.",
];

const UPDATE_STEPS = [
  "새 파일을 내려받아 압축을 풀고, 기존 폴더의 파일을 덮어씁니다.",
  "chrome://extensions 에서 도우미의 새로고침(↻)을 누릅니다.",
  "이 화면도 새로고침합니다.",
];

function GuideSection({ title, open = false, children }: { title: string; open?: boolean; children: ReactNode }) {
  return (
    <details open={open} className="border-t py-3">
      <summary className="cursor-pointer text-xs font-semibold">{title}</summary>
      <div className="mt-2 text-[11px] leading-relaxed text-muted-foreground">{children}</div>
    </details>
  );
}

function Steps({ items }: { items: readonly string[] }) {
  return (
    <ol className="list-decimal space-y-1 pl-4">
      {items.map((item) => <li key={item}>{item}</li>)}
    </ol>
  );
}

/** 방송대 게시 도우미(Chrome 확장) 내려받기와 설치·업데이트 안내 */
export function KnouExtensionGuide() {
  return (
    <Card id="knou-extension-guide" className="scroll-mt-20 py-5 sm:py-6">
      <CardContent className="px-5 sm:px-6">
        <h2 className="text-base font-semibold">방송대 게시 도우미 설치</h2>
        <p className="mt-1 text-xs text-muted-foreground">
          최신 버전 v{KNOU_EXTENSION_VERSION} · 컴퓨터의 Chrome에서 사용합니다 (Mac·Windows)
        </p>
        <Button asChild size="sm" className="my-4 w-full">
          <a href="/api/admin/knou-extension" download>
            <Download className="h-4 w-4" />
            확장 프로그램 내려받기 (.zip)
          </a>
        </Button>

        <GuideSection title="처음 설치하기" open><Steps items={INSTALL_STEPS} /></GuideSection>
        <GuideSection title="새 버전으로 업데이트하기"><Steps items={UPDATE_STEPS} /></GuideSection>
        <GuideSection title="도우미가 하는 일">
          <ul className="list-disc space-y-1 pl-4">
            {FEATURES.map((item) => <li key={item}>{item}</li>)}
          </ul>
        </GuideSection>
        <GuideSection title="권한과 주의할 점">
          <ul className="list-disc space-y-1 pl-4">
            <li>방송대 사이트에서만 동작하고, 방송대 비밀번호는 읽거나 저장하지 않습니다.</li>
            <li>글은 이 Chrome에 로그인된 방송대 계정으로 올라갑니다.</li>
            <li>‘확인 필요’가 나온 게시판은 다시 올리기 전에 방송대에서 글이 있는지 먼저 확인하세요.</li>
          </ul>
        </GuideSection>
      </CardContent>
    </Card>
  );
}
