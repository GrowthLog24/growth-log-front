"use client";

import { useState, useSyncExternalStore } from "react";
import { Dialog as DialogPrimitive } from "radix-ui";
import { Button } from "@/components/ui/button";
import { TrackedLink } from "@/presentation/components/common/TrackedLink";
import {
  getHideUntil,
  isExternalPopupLink,
  isPopupHidden,
  type HomePopupInput,
} from "@/domain/popup/rules";

/** "오늘 하루 보지 않기" 숨김 시각을 저장하는 localStorage 키 */
const HIDE_UNTIL_STORAGE_KEY = "growthlog:home-popup-hide-until";

/** 같은 탭 안에서 숨김 변경을 알리는 이벤트 */
const HIDE_CHANGE_EVENT = "growthlog:home-popup-hide-change";

function subscribeHidden(onChange: () => void): () => void {
  window.addEventListener("storage", onChange);
  window.addEventListener(HIDE_CHANGE_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(HIDE_CHANGE_EVENT, onChange);
  };
}

function readHidden(): boolean {
  try {
    return isPopupHidden(window.localStorage.getItem(HIDE_UNTIL_STORAGE_KEY), new Date());
  } catch {
    return false;
  }
}

/** 서버 렌더링에서는 팝업을 그리지 않고, 브라우저에서 숨김 여부를 확인한 뒤 띄웁니다. */
const getServerHidden = () => true;

function hideForToday(): void {
  try {
    window.localStorage.setItem(HIDE_UNTIL_STORAGE_KEY, String(getHideUntil(new Date())));
  } catch {
    // 저장이 막힌 환경(시크릿 모드 등)에서는 이번 방문에서만 닫힙니다.
  }
  window.dispatchEvent(new Event(HIDE_CHANGE_EVENT));
}

interface HomePopupCardProps {
  popup: Pick<HomePopupInput, "title" | "body" | "buttonText" | "buttonLink">;
  /** 버튼을 눌렀을 때 (홈에서는 팝업 닫기, 미리보기에서는 없음) */
  onButtonClick?: () => void;
  /** 다이얼로그 안에서 쓸 때 true — 제목을 다이얼로그 제목으로 연결합니다 */
  inDialog?: boolean;
}

/**
 * 홈 팝업 카드 본문 (제목·본문·버튼)
 *
 * 홈 팝업과 어드민 미리보기에서 같은 모양으로 씁니다.
 */
export function HomePopupCard({ popup, onButtonClick, inDialog = false }: HomePopupCardProps) {
  const hasButton = popup.buttonText.length > 0 && popup.buttonLink.length > 0;
  const external = isExternalPopupLink(popup.buttonLink);
  const title = (
    <h2 className="text-xl md:text-2xl font-bold text-gray-black leading-snug whitespace-pre-line break-keep">
      {popup.title}
    </h2>
  );

  return (
    <div className="px-6 pt-8 pb-6 text-center">
      {inDialog ? <DialogPrimitive.Title asChild>{title}</DialogPrimitive.Title> : title}
      {popup.body && (
        <p className="mt-3 text-[15px] text-gray-1 leading-relaxed whitespace-pre-line break-keep">
          {popup.body}
        </p>
      )}
      {hasButton && (
        <Button asChild size="lg" className="mt-6 w-full text-base">
          <TrackedLink
            href={popup.buttonLink}
            eventName="cta_click"
            eventParams={{ cta_type: "home_popup", cta_location: "home_popup" }}
            onClick={onButtonClick}
            {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
          >
            {popup.buttonText}
          </TrackedLink>
        </Button>
      )}
    </div>
  );
}

interface HomePopupProps {
  popup: HomePopupInput;
}

/**
 * 홈 안내 팝업
 *
 * "오늘 하루 보지 않기"를 누르면 브라우저에 다음 날 0시까지 숨김을 저장합니다.
 * "닫기"는 이번 방문에서만 닫습니다.
 */
export function HomePopup({ popup }: HomePopupProps) {
  const hidden = useSyncExternalStore(subscribeHidden, readHidden, getServerHidden);
  const [closed, setClosed] = useState(false);

  const open = !hidden && !closed;
  const close = () => setClosed(true);

  return (
    <DialogPrimitive.Root open={open} onOpenChange={(next) => !next && close()}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 fixed inset-0 z-50 bg-black/50" />
        <DialogPrimitive.Content
          aria-describedby={undefined}
          className="data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 fixed top-1/2 left-1/2 z-50 w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-2xl bg-white shadow-xl outline-none duration-200"
        >
          <HomePopupCard popup={popup} onButtonClick={close} inDialog />
          <div className="flex border-t border-gray-5 text-sm">
            <button
              type="button"
              onClick={hideForToday}
              className="flex-1 py-3.5 text-gray-2 transition-colors hover:bg-gray-6 hover:text-gray-1"
            >
              오늘 하루 보지 않기
            </button>
            <span className="w-px bg-gray-5" aria-hidden="true" />
            <DialogPrimitive.Close className="flex-1 py-3.5 font-medium text-gray-black transition-colors hover:bg-gray-6">
              닫기
            </DialogPrimitive.Close>
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
