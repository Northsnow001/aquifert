import { CmsField } from "@/components/cms-preview";
import { getSiteContent } from "@/lib/site-content/store";

export default async function VoyagePage() {
  const page = await getSiteContent();
  const heading = page.hubVoyage.heading;
  const columns = page.hubVoyage.columns;
  const lanes = [
    { lane: "AG to Brazil", vessel: "Supramax", rate: "$42–46", change: "+1.5" },
    { lane: "Baltic to ECSA", vessel: "Handymax", rate: "$38–41", change: "-0.5" },
    { lane: "US Gulf to India", vessel: "Panamax", rate: "$48–52", change: "+0.8" },
  ];
  return (
    <section className="rounded-xl border border-border bg-surface">
      <div className="border-b border-border px-5 py-4">
        <h1 className="text-lg font-black"><CmsField field="title" text={heading.title} as="span" /></h1>
        <CmsField field="description" text={heading.description} as="p" className="text-sm text-mid" />
      </div>
      <table className="w-full text-[14.5px]">
        <thead>
          <tr className="bg-s3 text-left font-mono text-[11px] uppercase tracking-wider text-mid">
            <th className="px-5 py-2">{columns.lane}</th>
            <th className="px-5 py-2">{columns.vessel}</th>
            <th className="px-5 py-2">{columns.rate}</th>
            <th className="px-5 py-2">{columns.change}</th>
          </tr>
        </thead>
        <tbody>
          {lanes.map((row) => (
            <tr key={row.lane} className="border-t border-border">
              <td className="px-5 py-3">{row.lane}</td>
              <td className="px-5 py-3">{row.vessel}</td>
              <td className="px-5 py-3 font-mono">{row.rate}</td>
              <td className="px-5 py-3 font-mono">{row.change}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
