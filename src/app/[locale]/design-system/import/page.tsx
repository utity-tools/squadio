import { Columns, Fix, Progress, Upload } from "@/components/design-system/import";
import { DocPage } from "@/components/design-system/doc";
import { siteMetadata } from "@/components/design-system/metadata";
import { assertLocale } from "@/i18n/locale";

export const generateMetadata = () => siteMetadata("import");

export default async function ImportPage() {
  await assertLocale();
  return (
    <DocPage slug="import">
      <Upload />
      <Progress />
      <Columns />
      <Fix />
    </DocPage>
  );
}
