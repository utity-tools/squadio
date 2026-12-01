"use client";

import { PlusIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { type ReactNode, useCallback, useState } from "react";

import { useSummaryFormat } from "@/components/summary/summary-format";
import { Alert, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Chip, type ChipTone } from "@/components/ui/chip";
import { Checkbox, Radio } from "@/components/ui/choice";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { EmptyArt, EmptyState } from "@/components/ui/empty-state";
import { Field, controlClassName } from "@/components/ui/field";
import { InfoTip } from "@/components/ui/info-tip";
import { LineTabs } from "@/components/ui/line-tabs";
import { Kpi, Panel } from "@/components/ui/panel";
import { Segmented, SegmentedItem } from "@/components/ui/segmented";
import { Select } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";

import { Doc, Scroll } from "./doc";
import { type Said, Toast } from "./upcoming";

const useSample = () => useTranslations("DesignSystem.samples.components");

export const Row = ({ children }: { children: ReactNode }) => (
  <div className="flex flex-wrap items-center gap-3">{children}</div>
);

export function Buttons() {
  const t = useSample();
  return (
    <Doc id="buttons">
      <Row>
        <Button>{t("save")}</Button>
        <Button variant="outline">{t("cancel")}</Button>
        <Button variant="secondary">{t("secondary")}</Button>
        <Button variant="ghost">{t("ghost")}</Button>
        <Button variant="link">{t("link")}</Button>
        <Button variant="destructive">{t("delete")}</Button>
        <Button variant="outline" size="icon" aria-label={t("add")}>
          <PlusIcon aria-hidden />
        </Button>
      </Row>
      <Row>
        <Button disabled>{t("disabled")}</Button>
        <Button aria-disabled className="aria-disabled:opacity-50">
          {t("saving")}
        </Button>
        <Button size="sm" variant="outline">
          {t("small")}
        </Button>
        <Button size="lg">{t("large")}</Button>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline">{t("menu")}</Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuItem>{t("duplicate")}</DropdownMenuItem>
            <DropdownMenuItem>{t("rename")}</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        <Segmented defaultValue="tree" aria-label={t("view")}>
          <SegmentedItem value="tree">{t("tree")}</SegmentedItem>
          <SegmentedItem value="table">{t("table")}</SegmentedItem>
        </Segmented>
      </Row>
    </Doc>
  );
}

const CHIPS = [
  "chosen",
  "alternative",
  "draft",
  "ok",
  "warn",
  "bad",
  "pending",
  "error",
  "open",
  "demo",
  "muted",
] as const satisfies readonly ChipTone[];

export function Chips() {
  const t = useSample();
  return (
    <Doc id="chips">
      <Row>
        {CHIPS.map((tone) => (
          <Chip key={tone} tone={tone}>
            {t(`chips.${tone}`)}
          </Chip>
        ))}
      </Row>
    </Doc>
  );
}

export function Fields() {
  const t = useSample();
  return (
    <Doc id="fields">
      <div className="grid max-w-form gap-4 sm:grid-cols-2">
        <Field label={t("name")} help={t("nameHelp")}>
          {(control) => (
            <input {...control} className={controlClassName()} placeholder={t("project")} />
          )}
        </Field>
        <Field label={t("description")} optional>
          {(control) => <input {...control} className={controlClassName()} />}
        </Field>
        <Field label={t("week")} error={t("weekError")}>
          {(control) => (
            <input
              {...control}
              className={controlClassName({ numeric: true })}
              inputMode="numeric"
              defaultValue="52"
            />
          )}
        </Field>
        <Field label={t("category")}>
          {(control) => (
            <Select {...control}>
              <option>{t("senior")}</option>
              <option>{t("junior")}</option>
            </Select>
          )}
        </Field>
        <Field label={t("readOnly")}>
          {(control) => (
            <input
              {...control}
              readOnly
              className={controlClassName()}
              defaultValue={t("organization")}
            />
          )}
        </Field>
        <Field label={t("disabled")}>
          {(control) => (
            <input
              {...control}
              disabled
              className={cn(controlClassName(), "disabled:opacity-50")}
              defaultValue={t("noAccess")}
            />
          )}
        </Field>
      </div>
    </Doc>
  );
}

export function Notices() {
  const t = useSample();
  return (
    <Doc id="notices">
      <div className="grid gap-4 md:grid-cols-2">
        <Alert tone="warn">
          <AlertTitle>{t("ratesTitle")}</AlertTitle>
          <p>{t("ratesText")}</p>
        </Alert>
        <Alert tone="bad">
          <AlertTitle>{t("failedTitle")}</AlertTitle>
          <p>{t("failedText")}</p>
        </Alert>
        <EmptyState
          level={3}
          className="rounded-lg border px-4 py-8"
          art={<EmptyArt variant="outline" />}
          title={t("emptyTitle")}
          description={t("emptyText")}
          actions={<Button size="sm">{t("newProject")}</Button>}
        />
        <div aria-hidden className="flex flex-col gap-4 rounded-lg border p-4">
          <Skeleton className="h-5 w-1/3" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-5/6" />
          <Skeleton className="h-4 w-2/3" />
        </div>
      </div>
    </Doc>
  );
}

export function Tables() {
  const t = useSample();
  const sections = useTranslations("DesignSystem.sections");
  const { euros, percent } = useSummaryFormat();
  return (
    <Doc id="tables">
      <Scroll label={sections("tables.name")}>
        <Table>
          <TableHeader>
            <tr>
              <TableHead>{t("line")}</TableHead>
              <TableHead numeric>{t("planA")}</TableHead>
              <TableHead numeric>{t("planB")}</TableHead>
            </tr>
          </TableHeader>
          <TableBody>
            <TableRow>
              <TableCell>{t("revenue")}</TableCell>
              <TableCell numeric>{euros(12_000_000)}</TableCell>
              <TableCell numeric>{euros(12_000_000)}</TableCell>
            </TableRow>
            <TableRow selected>
              <TableCell>{t("cost")}</TableCell>
              <TableCell numeric>{euros(8_200_000)}</TableCell>
              <TableCell numeric>{euros(7_440_000)}</TableCell>
            </TableRow>
            <TableRow total>
              <TableCell>{t("margin")}</TableCell>
              <TableCell numeric>
                {euros(3_800_000)} · {percent(3_167)}
              </TableCell>
              <TableCell numeric>
                {euros(4_560_000)} · {percent(3_800)}
              </TableCell>
            </TableRow>
          </TableBody>
        </Table>
      </Scroll>
      <div className="grid gap-4 md:grid-cols-3">
        <Kpi label={t("margin")} value={euros(3_800_000)} />
        <Kpi label={t("rate")} value={t("pending")} pending />
        <Panel aria-label={t("panel")}>
          <h3 className="text-heading font-semibold">{t("panel")}</h3>
          <p className="text-body text-muted-foreground">
            <InfoTip label={t("whatMargin")} title={t("margin")} formula={t("marginFormula")}>
              {t("marginText")}
            </InfoTip>
            {t("panelText")}
          </p>
        </Panel>
      </div>
    </Doc>
  );
}

export function Inputs() {
  const t = useSample();
  const label = "flex items-center gap-3 pointer-coarse:min-h-11";
  return (
    <Doc id="inputs">
      <div className="grid max-w-form gap-x-8 gap-y-6 sm:grid-cols-2">
        <div className="flex flex-col gap-3 text-body">
          <label className={label}>
            <Checkbox /> {t("unchecked")}
          </label>
          <label className={label}>
            <Checkbox defaultChecked /> {t("checked")}
          </label>
          <label className={cn(label, "text-muted-foreground")}>
            <Checkbox disabled /> {t("disabled")}
          </label>
        </div>
        <fieldset className="flex flex-col gap-3 text-body">
          <legend className="sr-only">{t("role")}</legend>
          <label className={label}>
            <Radio name="sample-role" defaultChecked /> {t("member")}
          </label>
          <label className={label}>
            <Radio name="sample-role" /> {t("viewer")}
          </label>
        </fieldset>
        <Field label={t("category")}>
          {(control) => (
            <Select {...control}>
              <option>{t("senior")}</option>
              <option>{t("junior")}</option>
            </Select>
          )}
        </Field>
        <Field label={t("start")} optional>
          {(control) => <input {...control} type="date" className={controlClassName()} />}
        </Field>
        <Field label={t("description")} optional help={t("left")} className="sm:col-span-2">
          {(control) => (
            <textarea
              {...control}
              rows={4}
              className={cn(controlClassName(), "h-auto resize-y py-2")}
            />
          )}
        </Field>
      </div>
    </Doc>
  );
}

export function Menus() {
  const t = useSample();
  const [order, setOrder] = useState("risk");
  const [category, setCategory] = useState("all");
  return (
    <Doc id="menus">
      <div className="grid gap-8 md:grid-cols-2">
        <LineTabs
          label={t("file")}
          tabs={[
            {
              value: "result",
              name: t("result"),
              content: <p className="text-body">{t("resultText")}</p>,
            },
            {
              value: "history",
              name: t("history"),
              count: 3,
              content: <p className="text-body">{t("historyText")}</p>,
            },
            {
              value: "details",
              name: t("details"),
              content: <p className="text-body">{t("detailsText")}</p>,
            },
          ]}
        />
        <div className="flex flex-wrap items-center gap-2">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="sm">
                {t("order")}: {t(order === "risk" ? "risk" : "name")}
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start">
              <DropdownMenuLabel>{t("order")}</DropdownMenuLabel>
              <DropdownMenuRadioGroup value={order} onValueChange={setOrder}>
                <DropdownMenuRadioItem value="risk">{t("risk")}</DropdownMenuRadioItem>
                <DropdownMenuRadioItem value="name">{t("name")}</DropdownMenuRadioItem>
              </DropdownMenuRadioGroup>
            </DropdownMenuContent>
          </DropdownMenu>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="sm">
                {t("category")}: {t(category === "all" ? "all" : "senior")}
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start">
              <DropdownMenuRadioGroup value={category} onValueChange={setCategory}>
                <DropdownMenuRadioItem value="all">{t("all")}</DropdownMenuRadioItem>
                <DropdownMenuRadioItem value="senior">{t("senior")}</DropdownMenuRadioItem>
              </DropdownMenuRadioGroup>
            </DropdownMenuContent>
          </DropdownMenu>
          <p className="text-body">
            <InfoTip label={t("whatRate")} title={t("rate")} formula={t("rateFormula")}>
              {t("rateText")}
            </InfoTip>
            {t("rate")}
          </p>
        </div>
      </div>
    </Doc>
  );
}

export function Toasts() {
  const t = useSample();
  const [said, setSaid] = useState<{ what: Said; key: number } | null>(null);
  const close = useCallback(() => setSaid(null), []);
  const samples: readonly (readonly [string, Said])[] = [
    [t("saveRevision"), { text: t("saved"), tone: "done" }],
    [t("remove"), { text: t("removed"), tone: "done", undo: true }],
    [t("fail"), { text: t("failed"), tone: "failed" }],
  ];
  return (
    <Doc id="toasts">
      <div className="flex flex-wrap gap-2">
        {samples.map(([name, what]) => (
          <Button
            key={name}
            variant="outline"
            onClick={() => setSaid((last) => ({ what, key: (last?.key ?? 0) + 1 }))}
          >
            {name}
          </Button>
        ))}
      </div>
      <div className="flex flex-wrap gap-4">
        {samples.map(([name, what]) => (
          <Toast key={name} said={what} />
        ))}
      </div>
      {said && <Toast key={said.key} said={said.what} onClose={close} />}
    </Doc>
  );
}
