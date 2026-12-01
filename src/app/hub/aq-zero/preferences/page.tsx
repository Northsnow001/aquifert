import { PreferencesScreen } from "@/components/aq-zero/portal/preferences-screen";
import { aqZeroGate } from "@/lib/aq-zero/gate";
import { memberProfile } from "@/lib/aq-zero/members";
import { listCatalogueProducts, loadSettings } from "@/lib/aq-zero/store";
import { productImage, welcomeFromAnswers, welcomeLists } from "@/lib/aq-zero/welcome";

export const dynamic = "force-dynamic";

export default async function PreferencesPage() {
  const { user } = await aqZeroGate("/hub/aq-zero/preferences");
  const [profile, products, settings] = await Promise.all([memberProfile(user.id), listCatalogueProducts(), loadSettings()]);
  const visible = products.filter((product) => product.aqz_visible === true);
  const choices = welcomeLists(settings.settings.welcomeOptions);
  return (
    <PreferencesScreen
      initial={welcomeFromAnswers(profile?.answers)}
      products={visible.map((product) => ({
        id: String(product.name),
        label: String(product.name),
        spec: String(product.grade || product.category || ""),
            image: productImage(String(product.name), String(product.category || "")),
      }))}
      lists={{ biz: [...choices.biz], ctry: [...choices.ctry], orig: [...choices.orig], reg: [...choices.reg], port: [...choices.port], top: [...choices.top], freq: [...choices.freq] }}
    />
  );
}
