import { cookies } from "next/headers";
import { FeedCardHeader, FeedGrid, FeedItem, tileSizes } from "@/components/hub/feed-card";
import { FeedViewFrame } from "@/components/hub/feed-view";
import { HomeHero } from "@/components/hub/home-hero";
import { HomeTelex } from "@/components/hub/home-telex";
import { HubFreeStrip, HubRail } from "@/components/hub/hub-rail";
import { FeedThumb, StoryImage } from "@/components/hub/kit";
import { PaperForwardBrief } from "@/components/hub/paper-forward";
import { getHubAccess } from "@/lib/aq-modules/access";
import { getPrefs } from "@/lib/aq-modules/members";
import { publishedAnalysis } from "@/lib/aq-modules/store";
import { publishedTelex } from "@/lib/aq-modules/telex";
import { productOf, TELEX_PRODUCTS, type AnalysisNote } from "@/lib/aq-modules/types";
import { deskNow, formatDay } from "@/lib/content-types";
import { feedViewCookie, parseFeedView, type FeedView } from "@/lib/feed-view";
import { CmsSectionField } from "@/components/cms-preview";
import { isShown } from "@/lib/site-content/schema";
import { getSiteContent } from "@/lib/site-content/store";
import { getHubContent, sortHedge } from "@/lib/hub-content";
import { answerTerms, feedIsPersonal, matchesFeed } from "@/lib/onboarding/questions";
import { getOnboardingQuestions } from "@/lib/onboarding/store";
import { readTelexIds } from "@/lib/telex-reads/store";

export const dynamic = "force-dynamic";

/** TELEX and AQ View sit side by side; TELEX drops to four rows when AQ View is short, so the columns stay close in height. */
const FEED_COUNT = 5;
const TELEX_MIN = 4;

const noteProduct = (note: AnalysisNote) => productOf(`${note.products.join(" ")} ${note.title}`);

/** AQ View on the hub: the newest Market Analysis notes the desk publishes in admin. */
function AqViewCard({ notes, view, copy }: { notes: AnalysisNote[]; view: FeedView; copy: { title: string; subtitle: string; button: string; link: string; empty: string } }) {
  const odd = notes.length % 2 === 1;
  return (
    <FeedViewFrame feed="analysis" initial={view} labelledBy="aq-view-title" className="aq-card flex min-w-0 flex-col overflow-hidden">
      <FeedCardHeader id="aq-view-title" title={copy.title} subtitle={copy.subtitle} href={copy.link || "/hub/analysis"} button={copy.button} previewSection="aqView" />
      <FeedGrid>
        {notes.length === 0 ? <p className="col-span-full py-4 text-center text-[13px] text-mid"><CmsSectionField section="aqView" field="empty" text={copy.empty} as="span" /></p> : null}
        {notes.map((note, index) => {
          const lead = odd && index === 0;
          return (
            <FeedItem
              key={note.id}
              href={`/hub/analysis/${note.slug}`}
              lead={lead}
              thumb={<FeedThumb product={noteProduct(note)} pick={index} size={56} className="rounded-lg" />}
              image={<StoryImage product={noteProduct(note)} pick={index} sizes={tileSizes(lead)} />}
              chips={
                note.products.length
                  ? note.products.slice(0, 3).map((product) => (
                      <span key={product} className="rounded-md bg-s2 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-mid">
                        {product}
                      </span>
                    ))
                  : null
              }
              title={note.title}
              meta={`${note.author || "Aquifert Desk"} · ${formatDay(note.publishedAt)}`}
            />
          );
        })}
      </FeedGrid>
    </FeedViewFrame>
  );
}

export default async function HomePage() {
  const { user, admin, modules } = await getHubAccess();
  const [content, prefs, jar, readIds, site] = await Promise.all([getHubContent(), getPrefs(user), cookies(), readTelexIds(user), getSiteContent()]);

  const readable = publishedTelex(content.telex, admin ? "all" : user.plan).filter((item) => item.readable);
  const personal = feedIsPersonal({ admin, mockPlan: prefs.mockPlan, onboardingDone: prefs.onboardingDone });
  const terms = personal ? answerTerms(await getOnboardingQuestions(), prefs.onboardingAnswers) : [];
  const keep = (text: string, tags: string[], category: string) => !personal || matchesFeed({ text, tags, category }, prefs.interests, terms);
  const interested = readable.filter((item) => keep(`${item.headline} ${item.tags.join(" ")} ${item.paragraphs.join(" ")} ${item.product}`, item.tags, item.product));
  const saved = TELEX_PRODUCTS.filter((item) => prefs.telexProducts.includes(item));
  const shown = saved.length ? interested.filter((item) => saved.includes(item.product)) : interested;

  const notes = publishedAnalysis(modules)
    .filter((note) => keep(`${note.title} ${note.products.join(" ")} ${note.regions.join(" ")}`, [...note.products, ...note.regions], productOf(`${note.products.join(" ")} ${note.title}`)))
    .slice(0, FEED_COUNT);
  const telexCount = notes.length >= FEED_COUNT ? FEED_COUNT : TELEX_MIN;
  const hedgeReports = sortHedge(content.hedgeReports).filter((item) => item.status === "published");

  return (
    <div className="flex flex-col gap-6 pb-2">
      <HomeHero name={user.name} variant="hub" line={site.hubHome.heading.title} />
      {isShown(site.hubHome.free) ? <HubFreeStrip copy={site.hubHome.free} /> : null}

      <div className="flex min-w-0 flex-col gap-6 lg:flex-row lg:items-start">
        <div className="order-2 flex min-w-0 flex-1 flex-col gap-6 lg:order-1">
          <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
            {isShown(site.hubHome.telex) ? <HomeTelex items={shown.slice(0, telexCount)} latest={readable[0]?.publishedAt} now={deskNow()} filter={saved} view={parseFeedView(jar.get(feedViewCookie("telex"))?.value)} readIds={readIds} copy={site.hubHome.telex} /> : null}
            {isShown(site.hubHome.aqView) ? <AqViewCard notes={notes} view={parseFeedView(jar.get(feedViewCookie("analysis"))?.value)} copy={site.hubHome.aqView} /> : null}
          </div>

          {isShown(site.hubHome.hedge) ? (
            hedgeReports.length ? (
              <PaperForwardBrief reports={hedgeReports} copy={site.hubHome.hedge} />
            ) : (
              <section className="aq-card px-5 py-4">
                <h2 className="text-[19px] font-extrabold uppercase leading-none tracking-[0.12em] text-navy-800">
                  <CmsSectionField section="hedge" field="title" text={site.hubHome.hedge.title} as="span" />
                </h2>
                <CmsSectionField section="hedge" field="empty" text={site.hubHome.hedge.empty} as="p" className="mt-2 text-[14px] text-mid" />
              </section>
            )
          ) : null}
        </div>

        {isShown(site.hubHome.rail) ? <HubRail user={user} modules={modules} copy={site.hubHome.rail} className="order-1 lg:order-2" /> : null}
      </div>
    </div>
  );
}
