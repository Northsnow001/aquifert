"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { WelcomeDialog } from "@/components/aq-zero-design/features/zero/welcome/WelcomeDialog";
import { PreferencesProvider } from "@/components/aq-zero-design/hooks/PreferencesProvider";
import type { ProductOption } from "@/components/aq-zero-design/types";
import { ChoiceListProvider, type ChoiceLists } from "@/components/aq-zero-design/features/zero/preferences/choice-lists";
import { saveWelcomeAction } from "@/app/hub/aq-zero/actions";
import type { WelcomeAnswers } from "@/lib/aq-zero/welcome";

export function WelcomeDesign({
  open,
  firstName,
  initial,
  products,
  lists,
}: {
  open: boolean;
  firstName: string;
  initial: WelcomeAnswers;
  products: ProductOption[];
  lists: ChoiceLists;
}) {
  const params = useSearchParams();
  const router = useRouter();
  const replay = params.get("welcome") === "1";
  const [step, setStep] = useState(0);
  const [closed, setClosed] = useState(false);
  if (closed || (!open && !replay)) return null;
  return (
    <ChoiceListProvider lists={lists}>
    <PreferencesProvider
      initial={initial}
      onSave={(selection) => {
        void saveWelcomeAction(selection).then((result) => {
          if (!result.ok) toast.error(result.message);
        });
      }}
    >
      <WelcomeDialog
        open
        step={step}
        firstName={firstName}
        products={products}
        onStepChange={setStep}
        onClose={(completed) => {
          setClosed(true);
          if (completed) {
            router.replace("/hub/aq-zero");
            router.refresh();
          }
        }}
      />
    </PreferencesProvider>
    </ChoiceListProvider>
  );
}
