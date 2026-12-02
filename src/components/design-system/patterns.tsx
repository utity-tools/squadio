"use client";

import { BookmarkIcon, CircleCheckIcon, GitBranchIcon, Trash2Icon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { Timeline } from "@/components/revisions/timeline";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Verdict } from "@/components/ui/checks";
import { Chip } from "@/components/ui/chip";
import { Dialog, DialogClose, DialogTrigger } from "@/components/ui/dialog";
import { Field, controlClassName } from "@/components/ui/field";
import { FormDialog, FormFooter, FormSheet } from "@/components/ui/form-layout";
import { FilterList } from "@/components/ui/filter-list";
import { Select } from "@/components/ui/select";
import { SettingsRow, SettingsSection } from "@/components/ui/settings";
import { Sheet, SheetClose, SheetTrigger } from "@/components/ui/sheet";
import { Standalone, StandaloneCard } from "@/components/ui/standalone";

import { Doc, Sample } from "./doc";
import { Row } from "./components";

const useSample = () => useTranslations("DesignSystem.samples.patterns");

const PROJECTS = [
  { name: "portal", state: "chosen" },
  { name: "cloud", state: "alternative" },
  { name: "booking", state: "draft" },
] as const;

export function List() {
  const t = useSample();
  const [search, setSearch] = useState("");
  const [tab, setTab] = useState<"all" | "chosen">("all");
  const shown = PROJECTS.filter(
    ({ name, state }) =>
      t(name).toLowerCase().includes(search.trim().toLowerCase()) &&
      (tab === "all" || state === "chosen"),
  );
  return (
    <Doc id="list">
      <FilterList
        searchLabel={t("search")}
        search={search}
        onSearch={setSearch}
        tabsLabel={t("projects")}
        tabs={[
          { tab: "all", label: t("all"), count: PROJECTS.length },
          { tab: "chosen", label: t("withChosen"), count: 1 },
        ]}
        tab={tab}
        onTab={setTab}
        label={t("projects")}
        status={t("shown", { count: shown.length })}
        rows={shown.map(({ name, state }) => (
          <li key={name} className="flex items-center gap-3 px-4 py-3">
            <span className="min-w-0 flex-1 text-body font-semibold">{t(name)}</span>
            <Chip tone={state}>{t(state)}</Chip>
          </li>
        ))}
        empty={{ title: t("none"), description: t("noneHelp"), clear: t("clear") }}
        onClear={() => {
          setSearch("");
          setTab("all");
        }}
      />
    </Doc>
  );
}

export function ChecksPattern() {
  const t = useSample();
  return (
    <Doc id="checks">
      <div className="divide-y rounded-lg border">
        <Verdict
          tone="ok"
          title={t("canChoose")}
          detail={t("canChooseWhy")}
          actions={<Button>{t("choose")}</Button>}
        />
        <Verdict tone="warn" title={t("twoWarnings")} detail={t("twoWarningsWhy")} />
        <Verdict tone="bad" title={t("cannotChoose")} detail={t("cannotChooseWhy")} />
      </div>
    </Doc>
  );
}

const on = (day: number) => new Date(Date.UTC(2026, 10, day, 9, 30));

export function TimelinePattern() {
  const t = useSample();
  return (
    <Doc id="timeline">
      <Timeline
        label={t("history")}
        steps={[
          { key: "3", icon: CircleCheckIcon, tone: "chosen", text: t("stepChosen"), at: on(27) },
          { key: "2", icon: BookmarkIcon, tone: "plain", text: t("stepSaved"), at: on(26) },
          {
            key: "1",
            icon: GitBranchIcon,
            tone: "alternative",
            text: t("stepProposed"),
            at: on(25),
          },
        ]}
      />
    </Doc>
  );
}

function PersonFields() {
  const t = useSample();
  return (
    <>
      <Field label={t("name")}>
        {(control) => <input {...control} className={controlClassName()} />}
      </Field>
      <Field label={t("category")}>
        {(control) => (
          <Select {...control}>
            <option>{t("senior")}</option>
            <option>{t("junior")}</option>
          </Select>
        )}
      </Field>
      <Field label={t("week")} help={t("weekHelp")}>
        {(control) => (
          <input
            {...control}
            inputMode="numeric"
            className={controlClassName({ numeric: true })}
            defaultValue="40"
          />
        )}
      </Field>
    </>
  );
}

export function FormPattern() {
  const t = useSample();
  return (
    <Doc id="form">
      <Row>
        <Sheet>
          <SheetTrigger asChild>
            <Button variant="outline">{t("openSheet")}</Button>
          </SheetTrigger>
          <FormSheet
            title={t("newPerson")}
            description={t("newPersonWhy")}
            closeLabel={t("close")}
            footer={
              <>
                <SheetClose asChild>
                  <Button variant="outline">{t("cancel")}</Button>
                </SheetClose>
                <SheetClose asChild>
                  <Button>{t("save")}</Button>
                </SheetClose>
              </>
            }
          >
            <PersonFields />
          </FormSheet>
        </Sheet>
        <Dialog>
          <DialogTrigger asChild>
            <Button variant="outline">{t("openDialog")}</Button>
          </DialogTrigger>
          <FormDialog
            title={t("addToTeam")}
            closeLabel={t("close")}
            footer={
              <>
                <DialogClose asChild>
                  <Button variant="outline">{t("cancel")}</Button>
                </DialogClose>
                <DialogClose asChild>
                  <Button>{t("add")}</Button>
                </DialogClose>
              </>
            }
          >
            <PersonFields />
          </FormDialog>
        </Dialog>
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button variant="outline">{t("openConfirm")}</Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader icon={<Trash2Icon aria-hidden />}>
              <AlertDialogTitle>{t("removeTitle")}</AlertDialogTitle>
              <AlertDialogDescription>{t("removeWhy")}</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>{t("cancel")}</AlertDialogCancel>
              <AlertDialogAction variant="destructive">{t("remove")}</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </Row>
    </Doc>
  );
}

function Organization() {
  const t = useSample();
  return (
    <SettingsSection level={3} title={t("organization")}>
      <SettingsRow title={t("content")} description={t("contentWhy")} />
      <SettingsRow title={t("role")} description={t("roleWhy")} />
      <SettingsRow title={t("other")} description={t("otherWhy")}>
        <Button variant="outline" size="sm">
          {t("switch")}
        </Button>
      </SettingsRow>
    </SettingsSection>
  );
}

export function SettingsPattern() {
  const t = useSample();
  return (
    <Doc id="settings">
      <div className="flex max-w-settings flex-col gap-8">
        <Organization />
        <SettingsSection level={3} danger title={t("danger")}>
          <SettingsRow title={t("delete")} description={t("deleteWhy")}>
            <Button variant="danger">{t("deleteAction")}</Button>
          </SettingsRow>
        </SettingsSection>
      </div>
    </Doc>
  );
}

export function StandalonePattern() {
  const t = useSample();
  return (
    <Doc id="standalone">
      <div className="grid gap-4 xl:grid-cols-2">
        <Standalone inline footer={t("signInNote")}>
          <StandaloneCard level={3} title={t("signIn")} description={t("signInWhy")}>
            <Button size="lg">{t("github")}</Button>
            <Button size="lg" variant="outline">
              {t("google")}
            </Button>
          </StandaloneCard>
        </Standalone>
        <Standalone inline footer={t("inviteNote")}>
          <StandaloneCard level={3} title={t("invite")} description={t("inviteWhy")}>
            <Button size="lg">{t("accept")}</Button>
          </StandaloneCard>
        </Standalone>
      </div>
    </Doc>
  );
}

export function PhonePattern() {
  const t = useSample();
  return (
    <Doc id="phone">
      <div className="flex flex-wrap gap-6">
        <div className="w-80 max-w-full">
          <Sample name={`${t("workspaces")} · ${t("narrow")}`}>
            <SettingsSection level={3} title={t("workspaces")}>
              <SettingsRow title={t("other")} description={t("otherWhy")}>
                <Button variant="outline" size="sm">
                  {t("switch")}
                </Button>
              </SettingsRow>
            </SettingsSection>
          </Sample>
        </div>
        <div className="w-80 max-w-full">
          <Sample name={`${t("newPerson")} · ${t("narrow")}`}>
            <div className="rounded-lg border">
              <div className="flex flex-col gap-4 px-4 py-6">
                <PersonFields />
              </div>
              <FormFooter>
                <Button variant="outline">{t("cancel")}</Button>
                <Button>{t("save")}</Button>
              </FormFooter>
            </div>
          </Sample>
        </div>
      </div>
    </Doc>
  );
}
