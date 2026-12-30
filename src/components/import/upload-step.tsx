"use client";

import { ChevronRightIcon, DownloadIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { type ReactNode, type Ref, useId, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { fieldsOf, type ImportKind } from "@/lib/import/columns";
import {
  type CsvFile,
  decodeFile,
  type FileRefusal,
  MAX_IMPORT_BYTES,
  MAX_IMPORT_ROWS,
  readCsv,
} from "@/lib/import/csv";
import { writeTemplate } from "@/lib/import/write";
import { cn } from "@/lib/utils";

import { downloadCsv } from "./download";
import { DropBox, type DropState } from "./drop-box";
import { isNumeric } from "./kinds";

/** A file read in the browser: its name and what it holds. */
export type LoadedFile = { name: string; file: CsvFile };

/** Why a file was refused whole, besides the module's reasons: too large, or unreadable. */
export type UploadRefusal = FileRefusal | "too-large" | "unreadable";

/** Reads a file in the browser, refusing one past the byte cap before decoding it. */
export async function loadFile(
  file: File,
): Promise<{ ok: true; loaded: LoadedFile } | { ok: false; refusal: UploadRefusal }> {
  if (file.size > MAX_IMPORT_BYTES) return { ok: false, refusal: "too-large" };
  let bytes: Uint8Array;
  try {
    bytes = new Uint8Array(await file.arrayBuffer());
  } catch {
    return { ok: false, refusal: "unreadable" };
  }
  const decoded = decodeFile(bytes);
  if (!decoded.ok) return decoded;
  const read = readCsv(decoded.text);
  if (!read.ok) return read;
  const { separator, locale, header, rows } = read;
  return { ok: true, loaded: { name: file.name, file: { separator, locale, header, rows } } };
}

/** Each file's template, read back with the module: its header and two synthetic rows. */
const TEMPLATES = Object.fromEntries(
  (["categories", "people"] as const).map((kind) => {
    const text = writeTemplate(kind);
    return [kind, { text, file: readCsv(text) }];
  }),
) as Record<ImportKind, { text: string; file: ReturnType<typeof readCsv> }>;

type UploadStepProps = {
  /** Which file this is: it names the template and the input. */
  kind: ImportKind;
  headingRef: Ref<HTMLHeadingElement>;
  /** The id of what describes the step, such as what the file before it imported. */
  headingDescribedBy?: string;
  loaded: LoadedFile | null;
  /** A file read, or none once one is refused. */
  onLoaded: (loaded: LoadedFile | null) => void;
};

/**
 * M-01: one drop box that stays in its place as it goes from empty to dragged over, to the chosen
 * file or the one refused, saying what to do; the template under it, its columns folded.
 */
export function UploadStep({
  kind,
  headingRef,
  headingDescribedBy,
  loaded,
  onLoaded,
}: UploadStepProps) {
  const t = useTranslations("Import");
  const input = useRef<HTMLInputElement>(null);
  const action = useRef<HTMLButtonElement>(null);
  const [refused, setRefused] = useState<{ refusal: UploadRefusal; name: string } | null>(null);
  const [dragging, setDragging] = useState(false);
  const id = useId();
  const { text: template, file: templateFile } = TEMPLATES[kind];
  const fields = fieldsOf(kind);
  const state: DropState = dragging ? "over" : refused ? "bad" : loaded ? "ready" : "idle";
  const faces: Record<DropState, [ReactNode, ReactNode]> = {
    idle: [t(`kinds.${kind}.drop`), t("upload.limits", { rows: MAX_IMPORT_ROWS })],
    over: [t("upload.dropHere"), t("upload.readHere")],
    ready: [
      loaded?.name,
      loaded &&
        t("upload.fileMeta", {
          rows: loaded.file.rows.length,
          columns: loaded.file.header.length,
          separator: loaded.file.separator,
        }),
    ],
    bad: [
      refused && t("upload.refused", { file: refused.name }),
      refused?.refusal === "header-only"
        ? t(`kinds.${kind}.headerOnly`)
        : refused && t(`upload.refusals.${refused.refusal}`, { rows: MAX_IMPORT_ROWS }),
    ],
  };
  const [title, detail] = faces[state];

  async function take(file: File | undefined) {
    if (!file) return;
    const result = await loadFile(file);
    if (result.ok) {
      setRefused(null);
      onLoaded(result.loaded);
    } else {
      // What the box shows is what the step goes on with: a refused file leaves none.
      setRefused({ refusal: result.refusal, name: file.name });
      onLoaded(null);
    }
  }

  return (
    <section aria-labelledby={`${id}-heading`} className="@container flex flex-col gap-6">
      <h2
        id={`${id}-heading`}
        ref={headingRef}
        tabIndex={-1}
        aria-describedby={headingDescribedBy}
        className="sr-only"
      >
        {t("upload.heading")}
      </h2>
      {/* GitHub's «Upload files»: a quiet drop area that becomes the file once chosen. */}
      <input
        ref={input}
        type="file"
        accept=".csv,text/csv"
        aria-label={t(`kinds.${kind}.input`)}
        tabIndex={-1}
        className="sr-only"
        onChange={(event) => {
          // Back from the file picker, the focus is on the box's button, whatever it now says.
          void take(event.target.files?.[0]).then(() => action.current?.focus());
          // The same file chosen again, after fixing it, is read again.
          event.target.value = "";
        }}
      />
      <DropBox
        state={state}
        title={title}
        detail={detail}
        action={
          state === "ready"
            ? t("columns.change")
            : state === "bad"
              ? t("upload.chooseAnother")
              : t("upload.choose")
        }
        actionRef={action}
        onAction={() => input.current?.click()}
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={(event) => {
          // Still over the box, on one of its children.
          if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragging(false);
        }}
        onDrop={(event) => {
          event.preventDefault();
          setDragging(false);
          // The button was hidden under the dragged file: the focus comes back to it.
          void take(event.dataTransfer.files[0]).then(() => action.current?.focus());
        }}
      />
      {/* Always there, so the file's name is announced when it arrives. */}
      <p role="status" className="sr-only">
        {loaded ? t("upload.chosen", { file: loaded.name, rows: loaded.file.rows.length }) : null}
      </p>

      <div className="flex flex-col gap-2 text-body">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="text-muted-foreground">{t("template.lead")}</span>
          <Button
            type="button"
            variant="link"
            className="h-auto p-0 text-body text-brand-text underline pointer-coarse:min-h-11"
            onClick={() => downloadCsv(t(`kinds.${kind}.templateFile`), template)}
          >
            <DownloadIcon aria-hidden="true" />
            {t(`kinds.${kind}.templateDownload`)}
          </Button>
        </div>
        <p className="text-small text-muted-foreground">
          {t(`kinds.${kind}.templateIntro`)} {t("upload.separators")}
        </p>
        {templateFile.ok && (
          <details className="group rounded-lg border">
            <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-3 text-small font-medium select-none focus-visible:outline-2 focus-visible:outline-ring [&::-webkit-details-marker]:hidden">
              <ChevronRightIcon
                aria-hidden="true"
                className="size-4 text-muted-foreground transition-transform group-open:rotate-90 motion-reduce:transition-none"
              />
              {t("template.show")}
            </summary>
            {/* Narrow windows scroll it: the keyboard reaches the scroller, so every column. */}
            <div
              role="group"
              aria-label={t("template.caption")}
              tabIndex={0}
              className="overflow-x-auto border-t"
            >
              <table className="w-full text-small">
                <caption className="sr-only">{t("template.caption")}</caption>
                <thead>
                  <tr>
                    {templateFile.header.map((header) => (
                      <th
                        key={header}
                        scope="col"
                        className="bg-subtle px-3 py-2 text-left font-mono font-normal whitespace-nowrap text-muted-foreground"
                      >
                        {header}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {templateFile.rows.map((row) => (
                    <tr key={row.row} className="border-t">
                      {row.cells.map((cell, index) => (
                        <td
                          key={templateFile.header[index]}
                          className={cn(
                            "px-3 py-2 whitespace-nowrap",
                            fields[index] !== undefined &&
                              isNumeric(kind, fields[index]) &&
                              "text-right tabular-nums",
                          )}
                        >
                          {cell}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        )}
      </div>

      <ol
        aria-label={t("how.heading")}
        className="flex flex-col gap-1 text-small text-muted-foreground @2xl:flex-row @2xl:flex-wrap @2xl:gap-x-6"
      >
        {(["first", "match", "review", "all"] as const).map((key, index) => (
          <li key={key}>
            {index + 1}. {t(`how.${key}`)}
          </li>
        ))}
      </ol>
    </section>
  );
}
