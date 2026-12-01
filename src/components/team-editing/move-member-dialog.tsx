"use client";

import { useTranslations } from "next-intl";
import { useId, useState } from "react";

import { useScenarioStore } from "@/components/scenario/scenario-editor";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { FormDialogContent, FormPanel } from "@/components/ui/form-layout";
import { Select } from "@/components/ui/select";
import type { Change } from "@/lib/scenarios/change";
import { moveTargets } from "@/lib/scenarios/move-targets";

import { DialogField, useFieldProblem } from "./fields";

export type MoveMemberDialogProps = {
  id: string;
  nameOf: (id: string) => string;
  dispatch: (change: Change) => boolean;
  /** Where the dialog renders: the team region. */
  container: HTMLElement | null;
  /** `done` is true once the assignment moved. */
  onClose: (done: boolean) => void;
};

/** The value of "no one", the top of the team: no assignment id is empty. */
const TOP = "";

/** "Move to…": who the assignment reports to, among the moves the change model accepts. */
export function MoveMemberDialog({
  id,
  nameOf,
  dispatch,
  onClose,
  container,
}: MoveMemberDialogProps) {
  const t = useTranslations("TeamEditing");
  const store = useScenarioStore();
  const fieldId = useId();
  const { managers, root } = moveTargets(store.getState().history.team, id);
  const [reportsTo, setReportsTo] = useState(root ? TOP : (managers[0] ?? TOP));
  const problem = useFieldProblem<"reportsTo">();

  function submit() {
    if (dispatch({ type: "move", id, reportsTo: reportsTo === TOP ? null : reportsTo })) {
      onClose(true);
      return;
    }
    problem.refused("reportsTo", store.getState().rejection?.reason ?? "invalid");
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose(false)}>
      <FormDialogContent
        closeLabel={t("close")}
        container={container}
        aria-describedby={undefined}
        onCloseAutoFocus={(event) => event.preventDefault()}
      >
        <FormPanel
          title={t("moveTitle", { name: nameOf(id) })}
          onSubmit={submit}
          footer={
            <>
              <Button type="button" variant="outline" onClick={() => onClose(false)}>
                {t("cancel")}
              </Button>
              <Button type="submit">{t("moveSubmit")}</Button>
            </>
          }
        >
          <DialogField id={fieldId} label={t("reportsTo")} problem={problem.alertFor("reportsTo")}>
            <Select
              id={fieldId}
              value={reportsTo}
              onChange={(event) => {
                setReportsTo(event.target.value);
                problem.clear();
              }}
              {...problem.fieldProps("reportsTo")}
            >
              {root && <option value={TOP}>{t("nobody")}</option>}
              {managers.map((manager) => (
                <option key={manager} value={manager}>
                  {nameOf(manager)}
                </option>
              ))}
            </Select>
          </DialogField>
        </FormPanel>
      </FormDialogContent>
    </Dialog>
  );
}
