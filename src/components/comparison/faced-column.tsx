"use client";

import { useTranslations } from "next-intl";
import { type ReactNode, useState } from "react";

import { Segmented, SegmentedItem } from "@/components/ui/segmented";

// ADR 0020: while three scenarios do not fit, one of them faces the baseline and a picker says
// which. The picked one is an attribute of the table's card; CSS hides the other column by it, so
// the rows stay on the server and no script measures the width.

/** The comparison's card, with the picker over its table when there is something to pick. */
export function FacedColumn({
  others,
  className,
  children,
}: {
  /** The columns after the baseline, in their order. */
  others: readonly { id: string; name: string }[];
  className?: string;
  children: ReactNode;
}) {
  const t = useTranslations("Comparison");
  // Its id, not its place: a choice reorders the columns. The first other one when it is gone, or
  // has become the baseline.
  const [pickedId, setPickedId] = useState<string>();
  const place = Math.max(
    0,
    others.findIndex(({ id }) => id === pickedId),
  );
  return (
    <div data-faced={place + 1} className={className}>
      {others.length > 1 && (
        <div className="border-b p-3 @lg/comparison:hidden">
          <Segmented
            aria-label={t("facing")}
            value={others[place]?.id}
            onValueChange={setPickedId}
            className="flex w-full items-stretch"
          >
            {others.map(({ id, name }) => (
              <SegmentedItem
                key={id}
                value={id}
                className="h-auto min-h-7.5 min-w-0 flex-1 scroll-mt-(--bar-height) px-2 py-1 whitespace-normal pointer-coarse:min-h-11"
              >
                {/* Copies differ at the end of their name, so it wraps before it is cut. */}
                <span className="line-clamp-3 min-w-0 wrap-anywhere">{name}</span>
              </SegmentedItem>
            ))}
          </Segmented>
        </div>
      )}
      {children}
    </div>
  );
}
