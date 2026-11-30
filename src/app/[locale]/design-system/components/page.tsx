import {
  Buttons,
  Chips,
  Fields,
  Inputs,
  Menus,
  Notices,
  Tables,
  Toasts,
} from "@/components/design-system/components";
import { DocPage } from "@/components/design-system/doc";
import { siteMetadata } from "@/components/design-system/metadata";
import { assertLocale } from "@/i18n/locale";

export const generateMetadata = () => siteMetadata("components");

export default async function ComponentsPage() {
  await assertLocale();
  return (
    <DocPage slug="components">
      <Buttons />
      <Chips />
      <Fields />
      <Notices />
      <Tables />
      <Inputs />
      <Menus />
      <Toasts />
    </DocPage>
  );
}
