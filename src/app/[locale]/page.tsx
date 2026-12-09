import { Landing } from "@/components/landing/landing";
import { inter } from "@/components/landing/landing-font";
import { assertLocale } from "@/i18n/locale";

export default async function LandingPage() {
  await assertLocale();
  return (
    <div className={`${inter.variable} flex flex-1 flex-col`}>
      <Landing />
    </div>
  );
}
