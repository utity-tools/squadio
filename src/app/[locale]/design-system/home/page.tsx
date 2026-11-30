import { CompareScreen } from "@/components/design-system/compare";
import {
  Activity,
  Cards,
  Costs,
  Origin,
  Rows,
  Scenarios,
  Steps,
} from "@/components/design-system/home";
import { DocPage } from "@/components/design-system/doc";
import { siteMetadata } from "@/components/design-system/metadata";
import { assertLocale } from "@/i18n/locale";

export const generateMetadata = () => siteMetadata("home");

export default async function HomePage() {
  await assertLocale();
  return (
    <DocPage slug="home">
      <Cards />
      <Steps />
      <Rows />
      <Scenarios />
      <CompareScreen />
      <Costs />
      <Activity />
      <Origin />
    </DocPage>
  );
}
