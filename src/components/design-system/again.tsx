"use client";

import { Fragment, type ReactNode, useEffect, useRef, useState } from "react";

/**
 * A decision that can be made over and over: in the app, once made, its button goes and the page
 * moves the focus on. Here `again` puts the sample back as it was, with the focus on its button,
 * and says what was done, where the app does.
 */
export function Again({
  done,
  children,
}: {
  done?: string;
  children: (again: () => void) => ReactNode;
}) {
  const [times, setTimes] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (times > 0) box.current?.querySelector("button")?.focus();
  }, [times]);
  return (
    <div ref={box}>
      <p role="status" className="sr-only">
        {times > 0 && done}
      </p>
      <Fragment key={times}>{children(() => setTimes((count) => count + 1))}</Fragment>
    </div>
  );
}
