import { siteMetadata } from "@/components/design-system/metadata";
import { SiteHome } from "@/components/design-system/site-home";
import { assertLocale } from "@/i18n/locale";

export const generateMetadata = () => siteMetadata();

export default async function DesignSystemPage() {
  await assertLocale();
  return <SiteHome />;
}
