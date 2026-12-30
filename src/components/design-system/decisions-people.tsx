"use client";

import { LayoutTemplateIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Segmented, SegmentedItem } from "@/components/ui/segmented";
import { Standalone } from "@/components/ui/standalone";
import { InvitationView } from "@/components/invitations/invitation-view";
import { RevokeDialog } from "@/components/members/invitations-panel";
import { MembersList, RemoveDialog } from "@/components/members/members-list";
import { DangerZone } from "@/components/organization/danger-zone";
import { SaveStoppedDialog } from "@/components/scenario/save-stopped-dialog";
import { ScenarioEditor, ScenarioStoreProvider } from "@/components/scenario/scenario-editor";
import { ExampleTeamDialog } from "@/components/team-editing/example-team-dialog";
import { Again } from "./again";
import { Still } from "./still";
import { Doc } from "./doc";
import { BASIS, id, save, taken } from "./team-member";

const useSay = () => useTranslations("DesignSystem.samples.decisionsPeople");

const refused = async () => ({ error: "failed" as const });

// ---------------------------------------------------------------- decisions

/** The app's own list, whose roles change here only; removing is in its own sample. */
export function RoleChange() {
  const [role, setRole] = useState<"member" | "viewer">("member");
  return (
    <Doc id="change-role">
      <div className="max-w-form">
        <MembersList
          members={[
            {
              id: "lucia",
              name: "Lucía Ferrer",
              role: "owner",
              email: "lucia@ejemplo.test",
              you: true,
            },
            { id: "marc", name: "Marc Oliva", role, email: "marc@ejemplo.test", you: false },
          ]}
          manage={{
            changeRole: async (_, form) => {
              setRole(form.get("role") === "viewer" ? "viewer" : "member");
              return { error: null };
            },
            remove: refused,
          }}
        />
      </div>
    </Doc>
  );
}

export function Remove() {
  const app = useTranslations("Members.manage");
  return (
    <Doc id="remove">
      <div className="flex flex-wrap items-center gap-2">
        <Again done={app("removed", { name: "Marc Oliva" })}>
          {(again) => (
            <RemoveDialog
              member={{
                id: "marc",
                name: "Marc Oliva",
                role: "member",
                email: "marc@ejemplo.test",
                you: false,
              }}
              remove={async () => ({ error: null })}
              onRemoved={again}
            />
          )}
        </Again>
        <Again>
          {(again) => (
            <RevokeDialog
              invitation={{
                id: "pau",
                email: "pau@ejemplo.test",
                role: "member",
                expiresAt: new Date("2026-12-07T12:00:00.000Z"),
                link: "https://squadio.test/invitations/pau",
              }}
              revoke={async () => ({ error: null })}
              onRevoked={again}
            />
          )}
        </Again>
      </div>
    </Doc>
  );
}

export function Delete() {
  const t = useSay();
  return (
    <Doc id="delete">
      <div className="max-w-form">
        {/* The organization's window closes; the account's, which would leave the page, fails. */}
        <DangerZone
          organizationName={t("northConsulting")}
          counts={{ projects: 4, scenarios: 9, people: 14, categories: 3, otherMembers: 2 }}
          deleteOrganization={async () => ({ error: null })}
          deleteAccount={refused}
        />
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
      <Still>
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
      </Still>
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
