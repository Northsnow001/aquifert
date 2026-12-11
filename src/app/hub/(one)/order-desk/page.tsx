import { OrderDeskBoard } from "@/components/hub/order-desk-board";
import { OrderSectionNav } from "@/components/hub/order-section-nav";
import { ComparePlans } from "@/components/hub/plans/compare-plans";
import { planAllowances } from "@/components/hub/plans/load";
import { ZeroPanel } from "@/components/hub/zero-panel";
import { isAdminUser } from "@/lib/admin-access";
import { getAqModules } from "@/lib/aq-modules/store";
import { getDeskSettings } from "@/lib/desk-settings/store";
import { activePorts, getFreightDesk } from "@/lib/freight-desk/store";
import { resolvePort } from "@/lib/ports";
import { getSession } from "@/lib/session";
import { findZeroRegistration } from "@/lib/zero-interest";
import { zeroSummary } from "@/lib/zero-types";
import { CmsField } from "@/components/cms-preview";
import { getSiteContent } from "@/lib/site-content/store";

export default async function OrderDeskPage({ searchParams }: { searchParams: Promise<{ tab?: string; product?: string; destination?: string }> }) {
  const [{ tab, product, destination }, user, site] = await Promise.all([searchParams, getSession(), getSiteContent()]);
  const [settings, freight] = await Promise.all([getDeskSettings(), getFreightDesk()]);
  const ports = activePorts(freight);
  const showZero = settings.zero.showOnHub;
  const prefilled = Boolean(product || destination);
  const zero = showZero && (tab === "zero" || (tab !== "desk" && !prefilled));
  const [registration, modules] = zero ? await Promise.all([user ? findZeroRegistration(user) : null, getAqModules()]) : [null, null];
  const allowances = modules ? await planAllowances(modules) : null;
  const heading = site.hubOrder;

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-5">
      <div>
        <h1 className="text-[26px] font-semibold tracking-[-0.02em] text-ink md:text-[30px]"><CmsField field="title" text={heading.heading.title} as="span" /></h1>
        <CmsField field={zero ? "tip" : "description"} text={zero ? heading.heading.tip : heading.heading.description} as="p" className="mt-1 text-[15.5px] text-mid" />
      </div>

      <OrderSectionNav current={zero ? "zero" : "desk"} labels={heading.tabs} />

      {zero ? (
        <ZeroPanel
          name={user?.name ?? ""}
          email={user?.email ?? ""}
          plan={user?.plan ?? "core"}
          admin={isAdminUser(user)}
          success={settings.zero.success}
          registered={registration ? zeroSummary(registration) : null}
          compare={modules && allowances ? <ComparePlans plan={user?.plan ?? null} allowances={allowances} access={modules.access} title={heading.compare.title} sub={heading.compare.sub} rows={heading.compare} /> : null}
          copy={heading.waitlist}
          cards={{ sprout: heading.sprout, harvest: heading.harvest, scale: heading.scale, analytics: heading.analytics }}
        />
      ) : (
        <OrderDeskBoard
          name={user?.name ?? ""}
          email={user?.email ?? ""}
          success={settings.orderDesk.success}
          labels={heading.deskForm}
          ports={ports}
          initial={{ product: typeof product === "string" ? product : undefined, destination: typeof destination === "string" ? resolvePort(destination, ports) : undefined }}
        />
      )}
    </div>
  );
}
