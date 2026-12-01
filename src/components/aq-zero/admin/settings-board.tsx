"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { DeskSections } from "@/components/aq-zero-design/features/admin/settings/DeskSections";
import { GeneralSections } from "@/components/aq-zero-design/features/admin/settings/GeneralSections";
import { SetupHealth, type HealthItem } from "@/components/aq-zero-design/features/admin/settings/SetupHealth";
import type { AqZeroSettings } from "@/components/aq-zero-design/types";
import { settingsAction } from "@/app/admin/aq-zero/actions";
import type { AqzQuestion } from "@/lib/aq-zero/questions";

export type SettingsDraft = {
  form: AqZeroSettings;
  questions: AqzQuestion[];
  updateReminderHours: number;
  welcomeOptions: Record<string, string[]>;
};

function currencyOf(value: string): AqZeroSettings["currency"] {
  return value === "EUR" || value === "GBP" ? value : "USD";
}

export function SettingsBoard({ draft }: { draft: SettingsDraft }) {
  const [value, setValue] = useState(draft.form);
  const [saved, setSaved] = useState(JSON.stringify(draft.form));
  const [justSaved, setJustSaved] = useState(false);
  const [pending, start] = useTransition();
  const dirty = JSON.stringify(value) !== saved;
  const set = (patch: Partial<AqZeroSettings>) => {
    setJustSaved(false);
    setValue((current) => ({ ...current, ...patch }));
  };
  const items: HealthItem[] = [
    { label: "Availability", ok: true, href: "#availability" },
    { label: "Weekly schedule", ok: value.times.every((time) => time.trim()), href: "#schedule" },
    { label: "Price alert", ok: Number(value.priceAlertPercent) > 0, href: "#pricing" },
    { label: "Plan labels", ok: Boolean(value.planLabel.trim() && value.annualLabel.trim()), href: "#plans" },
    { label: "Firm offer terms", ok: Boolean(value.terms.trim()), href: "#offers" },
    { label: "WeChat message", ok: Boolean(value.message.trim()), href: "#wechat" },
    { label: "Welcome questions", ok: value.questions.some((question) => question.shown), href: "#onboarding" },
  ];
  return (
    <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_300px]">
      <div className="flex min-w-0 flex-col gap-5">
        <GeneralSections value={value} set={set} />
        <DeskSections value={value} set={set} />
      </div>
      <SetupHealth
        items={items}
        dirty={dirty}
        saved={justSaved && !pending}
        onSave={() => start(async () => {
          const data = new FormData();
          if (value.available) data.set("enabled", "on");
          data.set("currency", value.currency);
          data.set("priceAlertPercent", value.priceAlertPercent);
          data.set("requestTime", value.times[0] || "09:00");
          data.set("deadlineTime", value.times[1] || "17:00");
          data.set("publishTime", value.times[2] || "08:00");
          data.set("validTime", value.times[3] || "17:00");
          if (value.autoOpen) data.set("autoCreateWeek", "on");
          if (value.secondApproval) data.set("twoPersonPublish", "on");
          data.set("firmOfferReplyHours", value.replyHours);
          data.set("updateReminderHours", String(draft.updateReminderHours));
          data.set("firmOfferTerms", value.terms);
          data.set("planPriceLabel", value.planLabel);
          data.set("annualPriceLabel", value.annualLabel);
          data.set("wechatRequest", value.message);
          data.set("defaultMinOrder", value.defaultMinimum);
          draft.questions.forEach((question, index) => {
            const shown = value.questions[index];
            data.set(`prompt_${question.id}`, question.prompt);
            data.set(`options_${question.id}`, question.options.join(", "));
            if (shown?.shown) data.set(`active_${question.id}`, "on");
            if (shown?.required) data.set(`required_${question.id}`, "on");
          });
          for (const [key, options] of Object.entries(draft.welcomeOptions)) data.set(`welcome_${key}`, options.join(", "));
          try {
            await settingsAction(data);
            setSaved(JSON.stringify(value));
            setJustSaved(true);
          } catch (error) {
            toast.error(error instanceof Error ? error.message : "Settings could not be saved.");
          }
        })}
      />
    </div>
  );
}

export function settingsDraft(input: {
  enabled: boolean;
  currency: string;
  priceAlertPercent: number;
  requestTime: string;
  deadlineTime: string;
  publishTime: string;
  validTime: string;
  planPriceLabel: string;
  annualPriceLabel: string;
  defaultMinOrderT: number | null;
  firmOfferReplyHours: number;
  firmOfferTerms: string;
  autoCreateWeek: boolean;
  twoPersonPublish: boolean;
  wechatRequest: string;
  updateReminderHours: number;
  welcomeOptions: Record<string, string[]>;
  questions: AqzQuestion[];
}): SettingsDraft {
  return {
    updateReminderHours: input.updateReminderHours,
    welcomeOptions: input.welcomeOptions,
    questions: input.questions,
    form: {
      available: input.enabled,
      times: [input.requestTime, input.deadlineTime, input.publishTime, input.validTime],
      currency: currencyOf(input.currency),
      priceAlertPercent: String(input.priceAlertPercent),
      planLabel: input.planPriceLabel,
      annualLabel: input.annualPriceLabel,
      defaultMinimum: input.defaultMinOrderT == null ? "" : String(input.defaultMinOrderT),
      replyHours: String(input.firmOfferReplyHours),
      terms: input.firmOfferTerms,
      autoOpen: input.autoCreateWeek,
      secondApproval: input.twoPersonPublish,
      message: input.wechatRequest,
      questions: input.questions.map((question) => ({
        label: question.prompt,
        step: question.step,
        options: question.options.length,
        shown: question.active,
        required: question.required,
      })),
    },
  };
}
