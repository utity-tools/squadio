"use client";

import { cn } from "@/lib/utils";
import { useTranslations } from "next-intl";
import { type ReactNode, useState } from "react";
import { Button } from "@/components/ui/button";
import { DecisionBox } from "@/components/ui/decision-box";
import { Radio } from "@/components/ui/choice";
import { Dialog, DialogClose, DialogTrigger } from "@/components/ui/dialog";
import { controlClassName, Field } from "@/components/ui/field";
import { FormDialog } from "@/components/ui/form-layout";
import { Segmented, SegmentedItem } from "@/components/ui/segmented";
import { Select } from "@/components/ui/select";
import { Confirm, Effects, Who } from "./decision-pieces";
import { Doc } from "./doc";
import { useFigures } from "./figures";
import { SettingsSection } from "./upcoming-patterns";

const useSay = () => useTranslations("DesignSystem.samples.decisionsPeople");
type Say = ReturnType<typeof useSay>;

const Row = ({ children }: { children: ReactNode }) => (
  <div className="flex flex-wrap items-center gap-2">{children}</div>
);

// ---------------------------------------------------------------- decisions

export function RoleChange() {
  const t = useSay();
  const [viewer, setViewer] = useState(false);
  return (
    <Doc id="change-role">
      <div className="max-w-form">
        <SettingsSection title={t("members")}>
          <Who name="Lucía Ferrer" detail="lucia@ejemplo.test">
            <span className="text-small text-muted-foreground">{t("owner")}</span>
          </Who>
          <Who name="Marc Oliva" detail="marc@ejemplo.test">
            <span className="text-small text-muted-foreground">
              {viewer ? t("viewer") : t("member")}
            </span>
            <Confirm
              trigger={
                <Button size="sm" variant="outline">
                  {viewer ? t("makeMember") : t("makeViewer")}
                </Button>
              }
              title={viewer ? t("makeMarcOlivaAMember") : t("makeMarcOlivaAViewer")}
              description={t("theChangeAppliesFromTheir")}
              confirm={viewer ? t("makeMember") : t("makeViewer")}
              busy={t("changing")}
              onConfirm={() => setViewer(!viewer)}
            >
              <Effects
                rows={
                  viewer
                    ? [
                        [t("gains"), t("ratesCostsAndMargins")],
                        [t("gains"), t("editingTeamsProjectsAndPeople")],
                      ]
                    : [
                        [t("loses"), t("ratesCostsAndMargins")],
                        [t("loses"), t("editingTeamsProjectsAndPeople")],
                        [t("keeps"), t("seeingProjectsScenariosAndTeams")],
                      ]
                }
              />
            </Confirm>
          </Who>
        </SettingsSection>
      </div>
    </Doc>
  );
}

export function Remove() {
  const t = useSay();
  return (
    <Doc id="remove">
      <Row>
        <Confirm
          danger
          trigger={<Button variant="outline">{t("remove")}</Button>}
          title={t("removeMarcOliva")}
          description={t("theyWillNoLongerSee")}
          confirm={t("remove2")}
          busy={t("removing")}
        >
          <Effects
            rows={[
              [t("loses"), t("accessAsSoonAsThey")],
              [t("keeps"), t("theirAccountAndTheirOther")],
              [t("keeps"), t("whatTheyDidHereAs")],
            ]}
          />
        </Confirm>
        <Confirm
          danger
          trigger={<Button variant="outline">{t("revoke")}</Button>}
          title={t("revokeTheInvitationToPau")}
          description={t("theirLinkWillStopWorking")}
          confirm={t("revoke2")}
          busy={t("revoking")}
        />
      </Row>
    </Doc>
  );
}

export function Delete() {
  const t = useSay();
  const [typed, setTyped] = useState("");
  return (
    <Doc id="delete">
      <div className="max-w-form">
        <SettingsSection danger title={t("dangerZone")}>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-3 px-4 py-4">
            <div className="min-w-56 flex-1">
              <p className="text-body font-semibold">{t("deleteTheOrganization")}</p>
              <p className="text-small text-muted-foreground">{t("everythingInItYourAccount")}</p>
            </div>
            <Confirm
              danger
              ready={typed.trim() === t("northConsulting")}
              trigger={
                <Button
                  variant="outline"
                  className="border-status-bad text-status-bad-text hover:tint-bad"
                >
                  {t("deleteTheOrganization2")}
                </Button>
              }
              title={t("deleteNorthConsulting")}
              description={t("itCannotBeUndone")}
              confirm={t("deleteTheOrganization")}
              busy={t("deleting")}
              onConfirm={() => setTyped("")}
            >
              <Effects
                rows={[
                  [t("deleted"), t("fourProjects9ScenariosAnd")],
                  [t("deleted"), t("n14People3CategoriesAnd")],
                  [t("keeps"), t("yourAccountAndYourOther")],
                ]}
              />
              <Field label={t("typeNorthConsultingToConfirm")}>
                {(control) => (
                  <input
                    {...control}
                    autoComplete="off"
                    className={controlClassName()}
                    value={typed}
                    onChange={(event) => setTyped(event.target.value)}
                  />
                )}
              </Field>
            </Confirm>
          </div>
        </SettingsSection>
      </div>
    </Doc>
  );
}

const examplesOf = (t: Say) =>
  [
    [
      t("proofOfConcept"),
      t("threeOpenRoles"),
      [
        ["Project Manager", 20],
        ["Senior Developer", 100],
        ["Frontend Developer", 50],
      ],
    ],
    [
      t("webApplication"),
      t("fiveOpenRoles"),
      [
        ["Project Manager", 50],
        ["Senior Developer", 100],
        ["Frontend Developer", 100],
        ["DevOps Engineer", 50],
        ["Junior Developer", 100],
      ],
    ],
    [
      t("maintenance"),
      t("threeOpenRoles"),
      [
        ["Project Manager", 20],
        ["Senior Developer", 50],
        ["Junior Developer", 100],
      ],
    ],
  ] as const;

export function Example() {
  const t = useSay();
  const f = useFigures();
  const [at, setAt] = useState(0);
  const chosen = examplesOf(t)[at];
  return (
    <Doc id="example-team">
      <div>
        <Dialog>
          <DialogTrigger asChild>
            <Button variant="outline">{t("startFromAnExample")}</Button>
          </DialogTrigger>
          <FormDialog
            size="lg"
            title={t("startFromAnExampleTeam")}
            description={t("openRolesOnlyYouPlace")}
            closeLabel={t("close")}
            footer={
              <>
                <DialogClose asChild>
                  <Button variant="outline">{t("cancel")}</Button>
                </DialogClose>
                <DialogClose asChild>
                  <Button>{t("create", { size: (chosen?.[1] ?? "").toLowerCase() })}</Button>
                </DialogClose>
              </>
            }
          >
            <div className="grid gap-6 @lg:grid-cols-2">
              <fieldset className="flex flex-col gap-2">
                <legend className="sr-only">{t("example")}</legend>
                {examplesOf(t).map(([name, size], index) => (
                  <label
                    key={name}
                    className={cn(
                      "flex cursor-pointer items-center gap-3 rounded-lg border px-4 py-3",
                      at === index ? "border-brand-solid" : "hover:bg-subtle",
                    )}
                  >
                    <Radio name="example" checked={at === index} onChange={() => setAt(index)} />
                    <span>
                      <span className="block text-body font-semibold">{name}</span>
                      <span className="text-small text-muted-foreground">{size}</span>
                    </span>
                  </label>
                ))}
              </fieldset>
              <div className="flex flex-col gap-4">
                {chosen?.[2].map(([role, share]) => (
                  <Field key={role} label={`${role} · ${f.percent(share)}`}>
                    {(control) => (
                      <Select {...control}>
                        <option>{role}</option>
                        <option>{t("leaveOut")}</option>
                      </Select>
                    )}
                  </Field>
                ))}
              </div>
            </div>
          </FormDialog>
        </Dialog>
      </div>
    </Doc>
  );
}

export function Invitation() {
  const t = useSay();
  const [state, setState] = useState("open");
  return (
    <Doc id="invitation">
      <Segmented aria-label={t("state")} value={state} onValueChange={setState}>
        <SegmentedItem value="open">{t("open")}</SegmentedItem>
        <SegmentedItem value="expired">{t("expired")}</SegmentedItem>
        <SegmentedItem value="used">{t("alreadyAccepted")}</SegmentedItem>
      </Segmented>
      <div className="flex max-w-standalone flex-col gap-6 rounded-xl border bg-card p-6">
        <div className="flex flex-col gap-1 text-center">
          <p className="font-heading text-page font-semibold">{t("youAreInvitedToNorth")}</p>
          <p className="text-body text-muted-foreground">{t("lucAFerrerInvitesYou")}</p>
        </div>
        {state === "open" ? (
          <>
            <Effects
              rows={[
                [t("youWillSee"), t("ratesCostsAndMargins")],
                [t("youCanDo"), t("editingTeamsProjectsAndPeople")],
              ]}
            />
            <div className="flex flex-col gap-2 text-center">
              <Button size="lg">{t("acceptTheInvitation")}</Button>
              <p className="text-small text-muted-foreground">{t("itExpiresOn7December")}</p>
            </div>
          </>
        ) : (
          <DecisionBox
            tone={state === "expired" ? "attention" : "chosen"}
            title={state === "expired" ? t("thisInvitationHasExpired") : t("youAreAlreadyAMember")}
            detail={state === "expired" ? t("askLuciaFerrerFor") : t("youAcceptedThisInvitation")}
            actions={
              <Button size="sm" variant="outline">
                {state === "expired" ? t("goToYourOrganization") : t("openNorthConsulting")}
              </Button>
            }
          />
        )}
      </div>
    </Doc>
  );
}

export function Stopped() {
  const t = useSay();
  return (
    <Doc id="save-stopped">
      <div>
        <Confirm
          trigger={<Button variant="outline">{t("seeTheNotice")}</Button>}
          title={t("thisPageCanNoLonger")}
          description={t("theScenarioHasChangedIn")}
          confirm={t("reloadThePage")}
          busy={t("reloading")}
        >
          <Effects
            rows={[
              [t("safe"), t("everythingSavedUntil1042")],
              [t("lost"), t("yourLast2ChangesOn")],
            ]}
          />
        </Confirm>
      </div>
    </Doc>
  );
}
