"use client";

import { WifiIcon, WifiOffIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useState, useSyncExternalStore } from "react";

import { cn } from "@/lib/utils";

/** How long «Conexión recuperada» stays once the network is back. */
export const CONNECTION_BACK_MS = 3000;

function subscribe(onChange: () => void) {
  window.addEventListener("online", onChange);
  window.addEventListener("offline", onChange);
  return () => {
    window.removeEventListener("online", onChange);
    window.removeEventListener("offline", onChange);
  };
}

/** Whether the browser has a network; on the server, as if it had. */
function useOnline() {
  return useSyncExternalStore(
    subscribe,
    () => navigator.onLine,
    () => true,
  );
}

/** Whether the network came back in the last 3 s. */
function useJustBack() {
  const [back, setBack] = useState(false);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const onOnline = () => {
      clearTimeout(timer);
      setBack(true);
      timer = setTimeout(() => setBack(false), CONNECTION_BACK_MS);
    };
    const onOffline = () => {
      clearTimeout(timer);
      setBack(false);
    };
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, []);
  return back;
}

/**
 * The band under the top bar while the network is down (S-04): amber, not red, since nobody is to
 * blame and it mends itself. When the network comes back it says so for 3 s, then goes. The status
 * region is always there, so both are heard.
 */
export function ConnectionBanner() {
  const t = useTranslations("Connection");
  const online = useOnline();
  const back = useJustBack();

  return (
    <div role="status">
      {!online && <ConnectionBand state="off" title={t("offline")} detail={t("offlineDetail")} />}
      {online && back && <ConnectionBand state="back" title={t("back")} />}
    </div>
  );
}

const STATES = {
  off: { icon: WifiOffIcon, disc: "tint-warn text-status-warn-text" },
  back: { icon: WifiIcon, disc: "tint-ok text-status-ok-text" },
};

/** What the band looks like: its state in a disc, and the words beside it, without a live region. */
export function ConnectionBand({
  state,
  title,
  detail,
}: {
  state: keyof typeof STATES;
  title: string;
  detail?: string;
}) {
  const { icon: Icon, disc } = STATES[state];
  return (
    <div className="flex min-h-12 items-center gap-3 border-b bg-card px-4 py-2 text-body">
      <span
        data-slot="connection-disc"
        aria-hidden
        className={cn("grid size-8 shrink-0 place-items-center rounded-full", disc)}
      >
        <Icon className="size-4" />
      </span>
      <p className="flex min-w-0 flex-1 flex-col">
        <span className="font-semibold">{title}</span>{" "}
        {detail && <span className="text-small text-muted-foreground">{detail}</span>}
      </p>
    </div>
  );
}
