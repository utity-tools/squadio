import { DocPage } from "@/components/design-system/doc";
import { siteMetadata } from "@/components/design-system/metadata";
import {
  ChecksPattern,
  FormPattern,
  List,
  PhonePattern,
  SettingsPattern,
  StandalonePattern,
  TimelinePattern,
} from "@/components/design-system/patterns";
import { assertLocale } from "@/i18n/locale";

export const generateMetadata = () => siteMetadata("patterns");

export default async function PatternsPage() {
  await assertLocale();
  return (
    <DocPage slug="patterns">
      <List />
      <ChecksPattern />
      <TimelinePattern />
      <FormPattern />
      <SettingsPattern />
      <StandalonePattern />
      <PhonePattern />
    </DocPage>
  );
}
