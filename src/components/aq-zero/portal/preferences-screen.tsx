"use client";

import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { LivePreview } from "@/components/aq-zero-design/features/zero/preferences/LivePreview";
import { PreferenceSectionCard } from "@/components/aq-zero-design/features/zero/preferences/PreferenceSectionCard";
import { PreferencesBanner } from "@/components/aq-zero-design/features/zero/preferences/PreferencesBanner";
import { PreferencesSaveBar } from "@/components/aq-zero-design/features/zero/preferences/PreferencesSaveBar";
import { BusinessFields, DashboardFields, MarketFields, UpdatesFields } from "@/components/aq-zero-design/features/zero/preferences/PreferenceSections";
import { ProductPicker } from "@/components/aq-zero-design/features/zero/preferences/ProductPicker";
import { PreferencesProvider } from "@/components/aq-zero-design/hooks/PreferencesProvider";
import { usePreferences } from "@/components/aq-zero-design/hooks/usePreferences";
import type { ProductOption } from "@/components/aq-zero-design/types";
import { ChoiceListProvider, type ChoiceLists } from "@/components/aq-zero-design/features/zero/preferences/choice-lists";
import { saveWelcomeAction } from "@/app/hub/aq-zero/actions";
import type { WelcomeAnswers } from "@/lib/aq-zero/welcome";

function Body({ products }: { products: ProductOption[] }) {
  const { selection } = usePreferences();
  return (
    <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
      <div className="flex min-w-0 flex-col gap-5">
        <PreferenceSectionCard num={1} title="Your business" sub="Company type and the countries you work in"><BusinessFields hints={false} /></PreferenceSectionCard>
        <PreferenceSectionCard num={2} title="Products" sub={`These lead your price board · ${selection.prod.length} selected`}><ProductPicker columns="md:grid-cols-3" products={products} /></PreferenceSectionCard>
        <PreferenceSectionCard num={3} title="Markets and regions" sub="Where you buy from, and where cargo goes"><MarketFields hints={false} idPrefix="prefs" /></PreferenceSectionCard>
        <PreferenceSectionCard num={4} title="Your dashboard" sub={`What appears on This week · ${selection.mod.length} on`}><DashboardFields /></PreferenceSectionCard>
        <PreferenceSectionCard num={5} title="Weekly updates" sub="What we tell you about, and where"><UpdatesFields channelCards={false} /></PreferenceSectionCard>
        <PreferencesSaveBar />
      </div>
      <LivePreview products={products} />
    </div>
  );
}

export function PreferencesScreen({ initial, products, lists }: { initial: WelcomeAnswers; products: ProductOption[]; lists: ChoiceLists }) {
  const router = useRouter();
  const filled = (["biz", "ctry", "prod", "orig", "reg", "port", "mod", "top", "chan", "freq"] as const).filter((key) => initial[key].length > 0).length;
  return (
    <ChoiceListProvider lists={lists}>
    <PreferencesProvider
      initial={initial}
      onSave={(selection) => {
        void saveWelcomeAction(selection).then((result) => {
          if (!result.ok) {
            toast.error(result.message);
            return;
          }
          toast.success("Preferences saved.");
          router.refresh();
        });
      }}
    >
      <PreferencesBanner pct={Math.round((filled / 10) * 100)} />
      <Body products={products} />
    </PreferencesProvider>
    </ChoiceListProvider>
  );
}
