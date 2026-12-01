"use client";

import { CheckIcon, CircleAlertIcon, XIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import {
  type ReactNode,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export type Said = {
  text: string;
  /** A failure is announced at once and stays until it is closed. */
  tone: "done" | "failed";
  /** What it offers to do about it, closing it: undo, try again. */
  action?: { label: string; act: () => void };
};

/** How long a result stays, unless the mouse or the focus is on it. */
export const TOAST_MS = 6000;

const ToastContext = createContext<((said: Said) => void) | null>(null);

/** Says what has just happened, at the window's bottom end. The next one replaces it. */
export function useToast() {
  const say = useContext(ToastContext);
  if (!say) throw new Error("useToast needs a ToastProvider above it");
  return say;
}

/** Holds the one toast there is, above every page, so it outlives the page that said it. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [shown, setShown] = useState<{ said: Said; key: number } | null>(null);
  const say = useCallback(
    (said: Said) => setShown((last) => ({ said, key: (last?.key ?? 0) + 1 })),
    [],
  );
  const close = useCallback(() => setShown(null), []);
  const toast = shown && <Toast key={shown.key} said={shown.said} onClose={close} />;

  return (
    <ToastContext value={say}>
      {children}
      {/* The regions are always there: what appears in one is announced, even over a dialog. */}
      <div className="fixed end-4 bottom-[max(1rem,env(safe-area-inset-bottom))] z-overlay max-w-[calc(100vw-2rem)] print:hidden">
        <div aria-live="polite">{shown?.said.tone === "done" && toast}</div>
        <div aria-live="assertive">{shown?.said.tone === "failed" && toast}</div>
      </div>
    </ToastContext>
  );
}

/** It never takes the focus. Closed with the focus in it, it gives it back to where it came from. */
function Toast({ said, onClose }: { said: Said; onClose: () => void }) {
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const cameFrom = useRef<HTMLElement | null>(null);
  const stays = hovered || focused || said.tone === "failed";

  useEffect(() => {
    if (stays) return;
    const timer = setTimeout(onClose, TOAST_MS);
    return () => clearTimeout(timer);
  }, [stays, onClose]);

  return (
    <div
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={({ currentTarget, relatedTarget }) => {
        setFocused(true);
        if (relatedTarget instanceof HTMLElement && !currentTarget.contains(relatedTarget)) {
          cameFrom.current = relatedTarget;
        }
      }}
      onBlur={() => setFocused(false)}
    >
      <ToastCard
        said={said}
        onClose={() => {
          if (focused) cameFrom.current?.focus();
          onClose();
        }}
      />
    </div>
  );
}

/** How a toast looks: on its own, a still sample. */
export function ToastCard({ said, onClose }: { said: Said; onClose?: () => void }) {
  const t = useTranslations("Toast");
  const { text, tone, action } = said;
  const Icon = tone === "done" ? CheckIcon : CircleAlertIcon;
  return (
    <div
      data-slot="toast"
      className="flex min-h-12 w-96 max-w-full items-center gap-3 rounded-lg border bg-popover py-1 ps-4 pe-2 text-body text-popover-foreground shadow-lg"
    >
      <Icon
        aria-hidden
        className={cn(
          "size-4 shrink-0",
          tone === "done" ? "text-status-ok-text" : "text-status-bad-text",
        )}
      />
      <p className="min-w-0 flex-1 wrap-anywhere">{text}</p>
      <span className="flex shrink-0 items-center">
        {action && (
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => {
              action.act();
              onClose?.();
            }}
          >
            {action.label}
          </Button>
        )}
        <Button
          type="button"
          size="icon-sm"
          variant="ghost"
          aria-label={t("close")}
          onClick={onClose}
        >
          <XIcon aria-hidden />
        </Button>
      </span>
    </div>
  );
}
