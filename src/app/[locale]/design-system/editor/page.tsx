import {
  Bar,
  BenchPiece,
  Canvas,
  Drag,
  Notices,
  Result,
  ScenarioPiece,
  TreeCards,
} from "@/components/design-system/editor";
import { TeamScreen } from "@/components/design-system/editor-table";
import { DocPage } from "@/components/design-system/doc";
import { siteMetadata } from "@/components/design-system/metadata";
import { assertLocale } from "@/i18n/locale";

export const generateMetadata = () => siteMetadata("editor");

export default async function EditorPage() {
  await assertLocale();
  return (
    <DocPage slug="editor">
      <Bar />
      <ScenarioPiece />
      <Result />
      <TreeCards />
      <BenchPiece />
      <Drag />
      <TeamScreen />
      <Canvas />
      <Notices />
    </DocPage>
  );
}
