import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Info, Lock, RadioTower } from "lucide-react";
import { btnSecondary } from "@/components/app/form";
import { TelexFilters } from "@/components/hub/aq1/telex-filters";
import { AppHeading } from "@/components/hub/app-heading";
import { Disclaimer, EmptyPanel } from "@/components/hub/kit";
import { TelexGuideButton } from "@/components/hub/telex-guide";
import { TelexList } from "@/components/hub/telex-list";
import { getHubAccess } from "@/lib/aq-modules/access";
import { getPrefs } from "@/lib/aq-modules/members";
import { publishedTelex, type TelexView } from "@/lib/aq-modules/telex";
import { TELEX_PRODUCTS, type TelexProduct } from "@/lib/aq-modules/types";
import { formatStamp } from "@/lib/content-types";
import { getHubContent } from "@/lib/hub-content";
import { answerTerms, feedIsPersonal, matchesFeed } from "@/lib/onboarding/questions";
import { getOnboardingQuestions } from "@/lib/onboarding/store";
import { fill } from "@/lib/site-content/app-sections";
import { getSiteContent } from "@/lib/site-content/store";
import { readTelexIds } from "@/lib/telex-reads/store";

export const metadata: Metadata = { title: "TELEX" };
export const dynamic = "force-dynamic";

const PAGE = 40;
const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

/** No `p` means "open on the saved default"; `p=all` means the member cleared it. */
function parseProducts(raw: string | undefined, fallback: TelexProduct[]): TelexProduct[] {
  if (raw === undefined) return fallback;
  if (raw === "all" || !raw.trim()) return [];
  const picked = raw.split(",").map((item) => item.trim());
  return TELEX_PRODUCTS.filter((item) => picked.includes(item));
}

/** Locked flashes are searched by headline and tags only, so a search never reveals what they say. */
const haystack = (item: TelexView) => [item.headline, item.tags.join(" "), item.product, item.readable ? item.paragraphs.join(" ") : ""].join(" ").toLowerCase();

export default async function TelexPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const { user, admin, can } = await getHubAccess();
  const [content, prefs, readIds, site] = await Promise.all([getHubContent(), getPrefs(user), readTelexIds(user), getSiteContent()]);
  const copy = site.hubTelex;

  const personal = feedIsPersonal({ admin, mockPlan: prefs.mockPlan, onboardingDone: prefs.onboardingDone });
  const terms = personal ? answerTerms(await getOnboardingQuestions(), prefs.onboardingAnswers) : [];
  const telex = publishedTelex(content.telex, admin ? "all" : user.plan).filter((item) =>
    !personal || matchesFeed({ text: `${item.headline} ${item.tags.join(" ")} ${item.paragraphs.join(" ")} ${item.product}`, tags: item.tags, category: item.product }, prefs.interests, terms),
  );
  const saved = TELEX_PRODUCTS.filter((item) => prefs.telexProducts.includes(item));
  const selected = parseProducts(first(params.p), saved);
  const query = (first(params.q) ?? "").slice(0, 120);
  const limit = Math.max(PAGE, Math.min(1000, Number(first(params.n)) || PAGE));

  const needle = query.trim().toLowerCase();
  const searched = needle ? telex.filter((item) => haystack(item).includes(needle)) : telex;
  const matches = selected.length ? searched.filter((item) => selected.includes(item.product)) : searched;
  const shown = matches.slice(0, limit);
  const counts = Object.fromEntries(TELEX_PRODUCTS.map((product) => [product, searched.filter((item) => item.product === product).length])) as Record<TelexProduct, number>;
  const locked = matches.filter((item) => !item.readable).length;

  const moreParams = new URLSearchParams({ p: selected.length ? selected.join(",") : "all", n: String(limit + PAGE) });
  if (query) moreParams.set("q", query);

  return (
    <div className="mx-auto max-w-4xl pb-2">
      <AppHeading
        page="hubTelex"
        guide="telex"
        actions={
          <>
            <TelexGuideButton />
            <Link href="/hub/analytics/telex" className={btnSecondary}>
              {can("aq-telex") ? <RadioTower className="h-4 w-4" /> : <Lock className="h-4 w-4" />} {copy.wire.label}
            </Link>
          </>
        }
      />

      <TelexFilters selected={selected} query={query} saved={saved} counts={counts} matching={matches.length} total={telex.length} copy={copy.filters} />

      <section className="aq-card mt-4 overflow-hidden" aria-label="Telex flashes" data-telex-page="feed">
        <div className="flex items-start gap-2 border-b border-border bg-s2 px-5 py-2.5 text-[13px] leading-relaxed text-mid">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-blue" aria-hidden />
          <p>
            {copy.banner.preliminary}
            {personal ? ` ${copy.banner.personal}` : null}
            {telex[0] ? ` ${fill(copy.banner.last, { date: formatStamp(telex[0].publishedAt) })}` : null}
            {locked ? (
              <>
                {" "}
                {fill(locked === 1 ? copy.banner.lockedOne : copy.banner.lockedMany, { count: locked })}{" "}
                <Link href="/hub/account/membership" className="font-semibold text-blue no-underline hover:underline">
                  {copy.banner.compare}
                </Link>
              </>
            ) : null}
          </p>
        </div>

        {matches.length ? (
          <TelexList items={shown} mode="preview" readIds={readIds} tourAnchor />
        ) : telex.length ? (
          <div className="p-5">
            <EmptyPanel
              title={copy.empty.filterTitle}
              body={needle ? fill(copy.empty.searchBody, { query, products: selected.length ? selected.join(", ") : "any product" }) : copy.empty.quietBody}
              action={
                <Link href="/hub/telex?p=all" className={btnSecondary}>
                  {copy.empty.showAll}
                </Link>
              }
            />
          </div>
        ) : (
          <div className="p-5">
            <EmptyPanel title={copy.empty.noneTitle} body={copy.empty.noneBody} />
          </div>
        )}

        {matches.length > shown.length ? (
          <div className="border-t border-border px-5 py-3 text-center">
            <Link href={`/hub/telex?${moreParams.toString()}`} scroll={false} className="inline-flex items-center gap-1 text-[14.5px] font-semibold text-blue no-underline hover:underline">
              {fill(copy.empty.more, { count: matches.length - shown.length })} <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        ) : null}
      </section>

      <div className="mt-4">
        <Disclaimer />
      </div>
    </div>
  );
}