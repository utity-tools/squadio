import { Connection, Empties, Errors, Loading } from "@/components/design-system/states";
import { DocPage } from "@/components/design-system/doc";
import { siteMetadata } from "@/components/design-system/metadata";
import { assertLocale } from "@/i18n/locale";

export const generateMetadata = () => siteMetadata("states");

export default async function StatesPage() {
  await assertLocale();
  return (
    <DocPage slug="states">
      <Errors />
      <Empties />
      <Loading />
      <Connection />
    </DocPage>
  );
}
