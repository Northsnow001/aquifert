import { PreferencesForm } from "@/components/aq-zero/portal/preferences-form";
import { aqZeroGate } from "@/lib/aq-zero/gate";
import { memberProfile } from "@/lib/aq-zero/members";
import { listCatalogueProducts, loadSettings } from "@/lib/aq-zero/store";
import { welcomeFromAnswers, welcomeLists } from "@/lib/aq-zero/welcome";

export const dynamic = "force-dynamic";

export default async function PreferencesPage() {
  const { user } = await aqZeroGate("/hub/aq-zero/preferences");
  const [profile, products, settings] = await Promise.all([memberProfile(user.id), listCatalogueProducts(), loadSettings()]);
  const visible = products.filter((product) => product.aqz_visible === true);
  return (
    <section>
      <div className="aqz-eyb">PREFERENCES</div>
      <h2 style={{ fontSize: 32, fontWeight: 800, marginBottom: 8 }}>What you want to see</h2>
      <PreferencesForm
        initial={welcomeFromAnswers(profile?.answers)}
        products={visible.map((product) => ({ id: String(product.id), name: String(product.name) }))}
        lists={welcomeLists(settings.settings.welcomeOptions)}
      />
    </section>
  );
}
