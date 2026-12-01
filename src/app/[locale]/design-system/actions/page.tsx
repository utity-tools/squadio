import { Category, Compare, Invite, Person, Project } from "@/components/design-system/actions";
import { Member } from "@/components/design-system/team-member";
import { DocPage } from "@/components/design-system/doc";
import { siteMetadata } from "@/components/design-system/metadata";
import { assertLocale } from "@/i18n/locale";

export const generateMetadata = () => siteMetadata("actions");

export default async function ActionsPage() {
  await assertLocale();
  return (
    <DocPage slug="actions">
      <Project />
      <Category />
      <Person />
      <Member />
      <Compare />
      <Invite />
    </DocPage>
  );
}
