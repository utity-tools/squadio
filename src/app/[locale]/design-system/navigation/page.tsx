import { Crumbs, Mobile, Organization, Sidebar } from "@/components/design-system/navigation";
import { DocPage } from "@/components/design-system/doc";
import { siteMetadata } from "@/components/design-system/metadata";
import { assertLocale } from "@/i18n/locale";

export const generateMetadata = () => siteMetadata("navigation");

export default async function NavigationPage() {
  await assertLocale();
  return (
    <DocPage slug="navigation">
      <Sidebar />
      <Crumbs />
      <Mobile />
      <Organization />
    </DocPage>
  );
}
