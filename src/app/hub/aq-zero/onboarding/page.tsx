import { btnPrimary, btnSecondary, fieldClass, labelClass } from "@/components/app/form";
import { aqZeroGate } from "@/lib/aq-zero/gate";
import { ONBOARDING_STEPS, questionsForStep } from "@/lib/aq-zero/questions";
import { listCatalogueProducts, loadSettings } from "@/lib/aq-zero/store";
import { saveOnboardingAction } from "@/app/hub/aq-zero/actions";

export const dynamic = "force-dynamic";

export default async function OnboardingPage({ searchParams }: { searchParams: Promise<{ step?: string }> }) {
  await aqZeroGate("/hub/aq-zero/onboarding");
  const { step: raw } = await searchParams;
  const step = Math.min(4, Math.max(1, Number(raw) || 1));
  const [{ settings }, products] = await Promise.all([loadSettings(), listCatalogueProducts()]);
  const questions = questionsForStep(settings.questions, step);
  const title = ONBOARDING_STEPS.find((item) => item.step === step)?.title ?? "AQ Zero";
  const catalogue = products.filter((product) => product.aqz_visible === true);
  const choices = catalogue.length ? catalogue : products.slice(0, 40);
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-5">
      <header>
        <p className="text-[13px] font-semibold uppercase tracking-[0.12em] text-dim">Step {step} of 4</p>
        <h1 className="text-[26px] font-semibold text-ink">{title}</h1>
      </header>
      <form action={saveOnboardingAction} className="aq-card flex flex-col gap-4 p-5">
        <input type="hidden" name="step" value={step} />
        {questions.map((question) => (
          <fieldset key={question.id} className="flex flex-col gap-2">
            <legend className={labelClass}>{question.prompt}{question.required ? " *" : ""}</legend>
            {question.type === "products" ? choices.map((product) => (
              <label key={String(product.id)} className="flex items-center gap-2 text-[15px] text-ink">
                <input type="checkbox" name="followed_products" value={String(product.id)} />
                {String(product.name)}
                <input className="h-10 w-28 rounded-xl border border-border px-2" name={`qty_${String(product.id)}`} type="number" min="1" step="1" aria-label={`Tonnes of ${String(product.name)}`} placeholder="Tonnes" />
              </label>
            )) : null}
            {question.type === "single" || question.type === "multiple" || question.type === "months" ? question.options.map((option) => (
              <label key={option} className="flex items-center gap-2 text-[15px] text-ink">
                <input type={question.type === "single" ? "radio" : "checkbox"} name={question.mapsTo} value={option} />
                {option}
              </label>
            )) : null}
            {question.type === "locations" || question.type === "text" || question.type === "phone" ? (
              <input className={fieldClass} name={question.mapsTo} required={question.required} inputMode={question.type === "phone" ? "tel" : "text"} placeholder={question.type === "locations" ? "One destination, or several separated by commas" : ""} />
            ) : null}
            {question.type === "number" ? <input className={fieldClass} name={question.mapsTo} type="number" min="1" step="1" /> : null}
          </fieldset>
        ))}
        <div className="flex flex-wrap gap-2">
          {step > 1 ? <a className={btnSecondary} href={`/hub/aq-zero/onboarding?step=${step - 1}`}>Back</a> : null}
          <button className={btnPrimary} type="submit">{step === 4 ? "Finish" : "Continue"}</button>
        </div>
      </form>
    </div>
  );
}
