"use client";

import { useActionState, useState } from "react";
import { CheckCircle2, CircleAlert } from "lucide-react";
import { updateProfile, type ProfileState } from "@/app/(auth)/actions";
import { btnPrimary, fieldClass, labelClass, noticeError, noticeOk } from "@/components/app/form";
import { CmsField } from "@/components/cms-preview";
import { CountrySelect } from "@/components/app/country-select";
import { WORLD_COUNTRIES } from "@/lib/countries";
import type { SessionUser } from "@/lib/session-shared";

function splitName(user: SessionUser) {
  if (user.firstName || user.lastName) {
    return { first: user.firstName ?? "", last: user.lastName ?? "" };
  }
  const parts = user.name.trim().split(/\s+/).filter(Boolean);
  return { first: parts[0] ?? "", last: parts.slice(1).join(" ") };
}

function Field({ label, children, className = "" }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <label className={`block ${className}`}>
      <span className={labelClass}>{label}</span>
      {children}
    </label>
  );
}

export function ProfileForm({ user, saved, title = "Profile details", labels }: { user: SessionUser; saved: boolean; title?: string; labels: import("@/lib/site-content/schema").SiteContent["hubProfile"]["form"] }) {
  const [state, action, pending] = useActionState(updateProfile, {} as ProfileState);
  const [country, setCountry] = useState(user.country === "United Kingdom (UK)" ? "United Kingdom" : (user.country ?? ""));
  const name = splitName(user);

  return (
    <form action={action} className="flex max-w-3xl flex-col gap-5">
      {saved ? (
        <p className={noticeOk}>
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" /> Profile saved.
        </p>
      ) : null}
      {state.error ? (
        <p className={noticeError}>
          <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" /> {state.error}
        </p>
      ) : null}

      <section className="aq-card p-5 md:p-6">
        <h2 className="text-[17px] font-semibold text-ink"><CmsField field="title" text={title} as="span" /></h2>
        <p className="mt-0.5 text-[15px] text-mid">How the desk addresses you and where replies go.</p>
        <div className="mt-5 grid gap-4 md:grid-cols-2">
          <Field label={labels.first}>
            <input name="firstName" required autoComplete="given-name" defaultValue={name.first} className={fieldClass} />
          </Field>
          <Field label={labels.last}>
            <input name="lastName" required autoComplete="family-name" defaultValue={name.last} className={fieldClass} />
          </Field>
          <Field label={labels.email} className="md:col-span-2">
            <input name="email" type="email" required autoComplete="email" defaultValue={user.email} className={fieldClass} />
          </Field>
        </div>
      </section>

      <section className="aq-card p-5 md:p-6">
        <h2 className="text-[17px] font-semibold text-ink">Billing address</h2>
        <p className="mt-0.5 text-[15px] text-mid">Used on quotes and invoices.</p>
        <div className="mt-5 grid gap-4 md:grid-cols-2">
          <Field label={labels.line1}>
            <input name="address1" required autoComplete="address-line1" defaultValue={user.address1 ?? ""} className={fieldClass} />
          </Field>
          <Field label={labels.line2}>
            <input name="address2" autoComplete="address-line2" defaultValue={user.address2 ?? ""} className={fieldClass} />
          </Field>
          <Field label={labels.city}>
            <input name="city" required autoComplete="address-level2" defaultValue={user.city ?? ""} className={fieldClass} />
          </Field>
          <div>
            <label htmlFor="profile-country" className={labelClass}>
              Country
            </label>
            <CountrySelect id="profile-country" name="country" value={country} onChange={setCountry} options={WORLD_COUNTRIES} />
          </div>
        </div>
      </section>

      <div className="flex justify-end">
        <button type="submit" disabled={pending} className={`${btnPrimary} w-full sm:w-auto`}>
          {pending ? labels.saving : labels.save}
        </button>
      </div>
    </form>
  );
}
