"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { deleteAlertAction, saveAlertAction } from "@/app/admin/(console)/alerts/actions";
import { btnDanger, btnPrimary, btnSecondary, input, label, textarea } from "@/components/admin/ui";
import type { AlertAudience, InAppAlert } from "@/lib/in-app-alerts/store";

const AUDIENCE_LABEL: Record<AlertAudience, string> = {
  all: "All users",
  aq_one: "AQ One",
  aq_flow: "AQ Flow",
  aq_zero: "AQ Zero",
};

const EMPTY = {
  title: "",
  body: "Would you like to join AQ Zero or AQ Flow to continue this trade, or sign up?",
  audience: "aq_one" as AlertAudience,
  buttonLabel: "See plans",
  href: "/hub/plans/join",
  published: true,
};

export function AlertsBoard({ alerts }: { alerts: InAppAlert[] }) {
  const [draft, setDraft] = useState(EMPTY);
  const [editing, setEditing] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const save = (published: boolean) => {
    start(async () => {
      const result = await saveAlertAction({ ...draft, id: editing ?? undefined, published });
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success(published ? "Alert published." : "Alert saved.");
      setDraft(EMPTY);
      setEditing(null);
    });
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <form
        className="rounded-2xl border border-border bg-white p-5"
        onSubmit={(event) => {
          event.preventDefault();
          save(true);
        }}
      >
        <label className={label}>
          Title
          <input className={`${input} mt-1`} value={draft.title} onChange={(event) => setDraft({ ...draft, title: event.target.value })} />
        </label>
        <label className={`${label} mt-3`}>
          Message
          <textarea className={`${textarea} mt-1`} rows={4} value={draft.body} onChange={(event) => setDraft({ ...draft, body: event.target.value })} />
        </label>
        <label className={`${label} mt-3`}>
          Who sees it
          <select className={`${input} mt-1`} value={draft.audience} onChange={(event) => setDraft({ ...draft, audience: event.target.value as AlertAudience })}>
            {Object.entries(AUDIENCE_LABEL).map(([value, text]) => (
              <option key={value} value={value}>
                {text}
              </option>
            ))}
          </select>
        </label>
        <label className={`${label} mt-3`}>
          Button
          <input className={`${input} mt-1`} value={draft.buttonLabel} onChange={(event) => setDraft({ ...draft, buttonLabel: event.target.value })} />
        </label>
        <label className={`${label} mt-3`}>
          Button link
          <input className={`${input} mt-1`} value={draft.href} onChange={(event) => setDraft({ ...draft, href: event.target.value })} />
        </label>
        <div className="mt-4 flex flex-wrap gap-2">
          <button type="submit" disabled={pending} className={btnPrimary}>
            Publish
          </button>
          <button type="button" disabled={pending} className={btnSecondary} onClick={() => save(false)}>
            Save draft
          </button>
        </div>
      </form>

      <ul className="space-y-3">
        {alerts.length === 0 ? <li className="rounded-2xl border border-border bg-white px-4 py-5 text-[13.5px] text-mid">No alerts yet.</li> : null}
        {alerts.map((alert) => (
          <li key={alert.id} className="rounded-2xl border border-border bg-white p-4">
            <p className="text-[15px] font-semibold text-ink">{alert.title}</p>
            <p className="mt-1 text-[13.5px] leading-relaxed text-mid">{alert.body}</p>
            <p className="mt-2 text-[12px] text-dim">
              {AUDIENCE_LABEL[alert.audience]} · {alert.published ? "Published" : "Draft"}
            </p>
            <div className="mt-3 flex gap-2">
              <button
                type="button"
                className={btnSecondary}
                onClick={() => {
                  setEditing(alert.id);
                  setDraft({
                    title: alert.title,
                    body: alert.body,
                    audience: alert.audience,
                    buttonLabel: alert.buttonLabel,
                    href: alert.href,
                    published: alert.published,
                  });
                }}
              >
                Edit
              </button>
              <button
                type="button"
                className={btnDanger}
                disabled={pending}
                onClick={() =>
                  start(async () => {
                    await deleteAlertAction(alert.id);
                    toast.success("Alert removed.");
                  })
                }
              >
                Remove
              </button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
