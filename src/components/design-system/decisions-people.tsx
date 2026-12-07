"use client";

import { LayoutTemplateIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { type ReactNode, useState } from "react";
import { Button } from "@/components/ui/button";
import { controlClassName, Field } from "@/components/ui/field";
import { Segmented, SegmentedItem } from "@/components/ui/segmented";
import { SettingsSection } from "@/components/ui/settings";
import { Standalone } from "@/components/ui/standalone";
import { InvitationView } from "@/components/invitations/invitation-view";
import { SaveStoppedDialog } from "@/components/scenario/save-stopped-dialog";
import { ScenarioEditor, ScenarioStoreProvider } from "@/components/scenario/scenario-editor";
import { ExampleTeamDialog } from "@/components/team-editing/example-team-dialog";
import { Confirm, Effects, Who } from "./decision-pieces";
import { Doc } from "./doc";
import { BASIS, id, save, taken } from "./team-member";

const useSay = () => useTranslations("DesignSystem.samples.decisionsPeople");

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
        <SettingsSection level={3} title={t("members")}>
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
        <SettingsSection level={3} danger title={t("dangerZone")}>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-3 px-4 py-4">
            <div className="min-w-56 flex-1">
              <p className="text-body font-semibold">{t("deleteTheOrganization")}</p>
              <p className="text-small text-muted-foreground">{t("everythingInItYourAccount")}</p>
            </div>
            <Confirm
              danger
              ready={typed.trim() === t("northConsulting")}
              trigger={<Button variant="danger">{t("deleteTheOrganization2")}</Button>}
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

/** The sample's organization: every role of the examples but the DevOps Engineer. */
const EXAMPLE_BASIS = {
  ...BASIS,
  categories: [
    { id: id("c", 2), name: "Project Manager" },
    { id: id("c", 1), name: "Senior Developer" },
    { id: id("c", 3), name: "Frontend Developer" },
    { id: id("c", 4), name: "Junior Developer" },
  ],
};

export function Example() {
  const app = useTranslations("ExampleTeams");
  const [from, setFrom] = useState<HTMLElement | null>(null);
  return (
    <Doc id="example-team">
      {/* The app's own picker, on an empty team; what it creates is taken and forgotten. */}
      <ScenarioStoreProvider>
        <ScenarioEditor
          scenarioId="sample"
          editing={{ basis: EXAMPLE_BASIS, team: [], version: 1 }}
          save={save}
        >
          <div>
            <Button
              variant="outline"
              aria-haspopup="dialog"
              onClick={(event) => setFrom(event.currentTarget)}
            >
              <LayoutTemplateIcon aria-hidden />
              {app("open")}
            </Button>
          </div>
          {from && (
            <ExampleTeamDialog
              dispatchAll={taken}
              container={null}
              onClose={() => {
                setFrom(null);
                requestAnimationFrame(() => from.focus());
              }}
            />
          )}
        </ScenarioEditor>
      </ScenarioStoreProvider>
    </Doc>
  );
}

export function Invitation() {
  const t = useSay();
  const app = useTranslations("Invitation");
  const [state, setState] = useState("open");
  const refusal = state === "expired" ? "expired" : state === "member" ? "already-member" : null;
  return (
    <Doc id="invitation">
      <Segmented aria-label={t("state")} value={state} onValueChange={setState}>
        <SegmentedItem value="open">{t("open")}</SegmentedItem>
        <SegmentedItem value="expired">{t("expired")}</SegmentedItem>
        <SegmentedItem value="member">{t("alreadyAMember")}</SegmentedItem>
      </Segmented>
      {/* The page itself, inline. Accepting here is refused as a member's would be, and opening the
          organization fails, so the sample never leaves the design system. */}
      <Standalone inline footer={app("signedInAs", { email: "pau@ejemplo.test" })}>
        <InvitationView
          key={state}
          level={3}
          invitationId="00000000-0000-4000-8000-000000000013"
          invitation={{
            organizationId: "00000000-0000-4000-8000-000000000001",
            organizationName: t("northConsulting"),
            role: "member",
            inviterName: "Lucía Ferrer",
            expiresAt: new Date("2026-12-07T12:00:00.000Z"),
            refusal,
          }}
          accept={async () => ({ error: "already-member" })}
          open={async () => ({ ok: false })}
        />
      </Standalone>
    </Doc>
  );
}

export function Stopped() {
  const t = useSay();
  const [from, setFrom] = useState<HTMLElement | null>(null);
  return (
    <Doc id="save-stopped">
      <div>
        <Button variant="outline" onClick={(event) => setFrom(event.currentTarget)}>
          {t("seeTheNotice")}
        </Button>
      </div>
      {/* The app's own window after a conflict; its reload here only closes it. */}
      {from && (
        <SaveStoppedDialog
          status="conflict"
          signUpOpen
          savedAt={new Date("2026-12-07T09:42:00.000Z")}
          unsavedSteps={2}
          reload={() => {
            setFrom(null);
            requestAnimationFrame(() => from.focus());
          }}
        />
      )}
    </Doc>
  );
}
