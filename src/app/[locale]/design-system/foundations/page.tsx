import { DocPage } from "@/components/design-system/doc";
import {
  Colour,
  Icons,
  Layers,
  Motion,
  Spacing,
  Surfaces,
  Type,
  Units,
  Words,
} from "@/components/design-system/foundations";
import { siteMetadata } from "@/components/design-system/metadata";
import { assertLocale } from "@/i18n/locale";

export const generateMetadata = () => siteMetadata("foundations");

export default async function FoundationsPage() {
  await assertLocale();
  return (
    <DocPage slug="foundations">
      <Spacing />
      <Type />
      <Colour />
      <Surfaces />
      <Icons />
      <Motion />
      <Layers />
      <Words />
      <Units />
    </DocPage>
  );
}
