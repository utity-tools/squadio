import {
  Boxes,
  ChooseDemo,
  Flow,
  HistoryDemo,
  InboxDemo,
  ProposeDemo,
  SaveDemo,
  UnchooseDemo,
} from "@/components/design-system/decisions";
import {
  Delete,
  Example,
  Invitation,
  Remove,
  RoleChange,
  Stopped,
} from "@/components/design-system/decisions-people";
import { DocPage } from "@/components/design-system/doc";
import { siteMetadata } from "@/components/design-system/metadata";
import { assertLocale } from "@/i18n/locale";

export const generateMetadata = () => siteMetadata("decisions");

export default async function DecisionsPage() {
  await assertLocale();
  return (
    <DocPage slug="decisions">
      <Flow />
      <Boxes />
      <ChooseDemo />
      <UnchooseDemo />
      <SaveDemo />
      <ProposeDemo />
      <HistoryDemo />
      <InboxDemo />
      <RoleChange />
      <Remove />
      <Delete />
      <Example />
      <Invitation />
      <Stopped />
    </DocPage>
  );
}
