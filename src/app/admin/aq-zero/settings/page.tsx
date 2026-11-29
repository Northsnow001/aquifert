import Link from "next/link";
import { PageHeader, Card, input, label, textarea, btnPrimary } from "@/components/admin/ui";
import { loadSettings } from "@/lib/aq-zero/store";
import { settingsAction } from "@/app/admin/aq-zero/actions";

export const dynamic = "force-dynamic";

export default async function AqZeroSettingsPage() {
  const { settings } = await loadSettings();
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="AQ Zero settings" description="Schedule, currency and onboarding questions. Prices and terms are not hard-coded." />
      <form action={settingsAction} className="flex flex-col gap-4">
        <Card className="p-5">
          <h2 className="text-[14.5px] font-semibold text-ink">Set-up checklist</h2>
          <ul className="mt-2 list-disc pl-5 text-[13.5px] text-mid">
            {[
              !settings.enabled ? "AQ Zero is switched off for members." : "",
              !settings.firmOfferTerms.trim() ? "Firm offer terms are empty." : "",
              !settings.wechatRequest.trim() ? "The WeChat price request is empty." : "",
              settings.questions.every((question) => !question.active) ? "No welcome question is active." : "",
            ].filter(Boolean).map((item) => <li key={item}>{item}</li>)}
            {settings.enabled && settings.firmOfferTerms.trim() && settings.wechatRequest.trim() && settings.questions.some((question) => question.active) ? <li>Set-up is complete.</li> : null}
          </ul>
        </Card>
        <Card className="grid gap-3 p-5 sm:grid-cols-2">
          <h2 className="text-[14.5px] font-semibold text-ink sm:col-span-2">Availability and weekly cycle</h2>
          <label className={`${label} sm:col-span-2 flex items-center gap-2`}><input type="checkbox" name="enabled" defaultChecked={settings.enabled} /> AQ Zero is available to members</label>
          <label className={label}>Currency<input className={`${input} mt-1`} name="currency" defaultValue={settings.currency} /></label>
          <label className={label}>Price alert percent<input className={`${input} mt-1`} name="priceAlertPercent" type="number" min="1" step="1" defaultValue={settings.priceAlertPercent} /></label>
          <label className={label}>WeChat request time, UK<input className={`${input} mt-1`} name="requestTime" defaultValue={settings.requestTime} /></label>
          <label className={label}>Reply deadline, UK<input className={`${input} mt-1`} name="deadlineTime" defaultValue={settings.deadlineTime} /></label>
          <label className={label}>Publish time, UK<input className={`${input} mt-1`} name="publishTime" defaultValue={settings.publishTime} /></label>
          <label className={label}>Valid until, UK<input className={`${input} mt-1`} name="validTime" defaultValue={settings.validTime} /></label>
          <label className={label}>Plan price label<input className={`${input} mt-1`} name="planPriceLabel" defaultValue={settings.planPriceLabel} placeholder="Set by the desk" /></label>
          <label className={label}>Annual price label<input className={`${input} mt-1`} name="annualPriceLabel" defaultValue={settings.annualPriceLabel} /></label>
          <label className={label}>Default minimum tonnes<input className={`${input} mt-1`} name="defaultMinOrder" type="number" min="0" defaultValue={settings.defaultMinOrderT ?? ""} /></label>
          <label className={label}>Hours for a firm offer reply<input className={`${input} mt-1`} name="firmOfferReplyHours" type="number" min="1" defaultValue={settings.firmOfferReplyHours} /></label>
          <label className={`${label} sm:col-span-2 flex items-center gap-2`}><input type="checkbox" name="autoCreateWeek" defaultChecked={settings.autoCreateWeek} /> Open the next price week automatically</label>
          <label className={`${label} sm:col-span-2 flex items-center gap-2`}><input type="checkbox" name="twoPersonPublish" defaultChecked={settings.twoPersonPublish} /> A second admin must approve before publish</label>
          <label className={`${label} sm:col-span-2`}>Firm offer terms<textarea className={`${textarea} mt-1`} name="firmOfferTerms" rows={4} defaultValue={settings.firmOfferTerms} /></label>
          <label className={`${label} sm:col-span-2`}>WeChat price request<textarea className={`${textarea} mt-1`} name="wechatRequest" rows={4} defaultValue={settings.wechatRequest} /></label>
        </Card>
        <Card className="p-5">
          <h2 className="text-[14.5px] font-semibold text-ink">Welcome questions</h2>
          <p className="mt-1 text-[12.5px] text-dim">These lists are the choices in the welcome pop-up and on Preferences. Separate choices with commas. Leave a box blank to keep the current choices.</p>
          <div className="mt-4 grid gap-3">
            {([
              ["biz", "Business types"],
              ["ctry", "Countries"],
              ["orig", "Origins"],
              ["reg", "Destination regions"],
              ["port", "Ports"],
              ["top", "Update topics"],
              ["freq", "How often"],
              ["chan", "Channels"],
            ] as const).map(([key, title]) => (
              <label key={key} className={label}>{title}
                <input className={`${input} mt-1`} name={`welcome_${key}`} defaultValue={(settings.welcomeOptions[key] ?? []).join(", ")} aria-label={title} />
              </label>
            ))}
          </div>
        </Card>
        <Card className="p-5">
          <h2 className="text-[14.5px] font-semibold text-ink">Onboarding questions</h2>
          <p className="mt-1 text-[12.5px] text-dim">Shown to the next AQ Zero subscriber. Separate choices with commas. The shared member questions stay on <Link className="text-blue" href="/admin/onboarding">Onboarding questions</Link>.</p>
          <div className="mt-4 flex flex-col gap-4">
            {settings.questions.map((question) => (
              <fieldset key={question.id} className="grid gap-2 border-t border-border pt-3">
                <label className={label}>{question.mapsTo}
                  <input className={`${input} mt-1`} name={`prompt_${question.id}`} defaultValue={question.prompt} aria-label={`Prompt for ${question.mapsTo}`} />
                </label>
                <label className={label}>Choices
                  <input className={`${input} mt-1`} name={`options_${question.id}`} defaultValue={question.options.join(", ")} aria-label={`Choices for ${question.mapsTo}`} />
                </label>
                <label className="flex items-center gap-2 text-[13px] text-ink"><input type="checkbox" name={`active_${question.id}`} defaultChecked={question.active} /> Active</label>
                <label className="flex items-center gap-2 text-[13px] text-ink"><input type="checkbox" name={`required_${question.id}`} defaultChecked={question.required} /> Required</label>
              </fieldset>
            ))}
          </div>
        </Card>
        <button className={btnPrimary} type="submit">Save settings</button>
      </form>
    </div>
  );
}
