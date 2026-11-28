"use client";

import { useMemo } from "react";
import { ArrowRight } from "lucide-react";
import { isShown, type SiteContent } from "@/lib/site-content/schema";
import { MarketingLayout } from "@/marketing/components/MarketingLayout";
import { Reveal } from "@/marketing/components/shared/Reveal";
import { VideoHero } from "@/marketing/components/shared/VideoHero";
import { SiteLink } from "@/marketing/components/shared/SiteLink";
import { Seo, ORGANIZATION_JSONLD, breadcrumbJsonLd } from "@/marketing/components/shared/Seo";
import { faqJsonLd } from "@/marketing/components/shared/Faq";
import { AQ_ZERO_FAQ, AqZeroStream, tierButton, tierButtonFeatured } from "@/components/aq-zero/stream";

const PLATFORM_BREADCRUMB = breadcrumbJsonLd([
  { name: "Home", path: "/" },
  { name: "Platform", path: "/platform" },
]);

export default function Platform({ content }: { content: SiteContent["platform"] }) {
  const { seo, hero, blocks } = content;
  const videos = (isShown(blocks) ? blocks.items : [])
    .filter((block) => block.video)
    .map((block) => ({ src: block.video, poster: block.image, label: block.label, caption: block.caption }));
  const jsonLd = useMemo(() => [ORGANIZATION_JSONLD, faqJsonLd(AQ_ZERO_FAQ), PLATFORM_BREADCRUMB], []);

  return (
    <MarketingLayout>
      <Seo
        title={seo.title}
        description={seo.description}
        keywords="fertiliser trading software, fertiliser quoting platform, fertiliser container tracking, fertiliser market intelligence, AQ Zero, fertiliser operations fee"
        path="/platform"
        image={hero.image || undefined}
        jsonLd={jsonLd}
      />

      {isShown(hero) ? (
        <VideoHero src={hero.video} poster={hero.image} videoLabel={hero.label} center>
          <Reveal>
            <h1 className="aqf-hero-title mx-auto max-w-3xl text-balance text-4xl font-extrabold leading-[1.06] tracking-tight sm:text-6xl">{hero.title}</h1>
            {hero.body ? <p className="aqf-hero-sub mx-auto mt-6 max-w-2xl whitespace-pre-line text-lg leading-relaxed sm:text-xl">{hero.body}</p> : null}
            <div className="mt-9 flex flex-wrap items-center justify-center gap-4">
              {hero.primaryLabel ? (
                <SiteLink href={hero.primaryLink || "/login"} className="inline-flex items-center rounded-full bg-teal-500 px-8 py-3.5 text-sm font-semibold text-white transition-colors hover:bg-teal-400">
                  {hero.primaryLabel} <ArrowRight className="ml-2 h-4 w-4" aria-hidden="true" />
                </SiteLink>
              ) : null}
              {hero.secondaryLabel ? (
                <SiteLink href={hero.secondaryLink || "/membership"} className="inline-flex items-center rounded-full border border-white/50 px-8 py-3.5 text-sm font-semibold text-white backdrop-blur-xs transition-colors hover:bg-white/10">
                  {hero.secondaryLabel}
                </SiteLink>
              ) : null}
            </div>
          </Reveal>
        </VideoHero>
      ) : null}

      <AqZeroStream
        videos={videos}
        sprout={
          <SiteLink href="/membership" className={tierButton}>
            Start with Sprout
          </SiteLink>
        }
        harvest={
          <SiteLink href="/membership" className={tierButtonFeatured}>
            Go with Harvest
          </SiteLink>
        }
        scale={
          <SiteLink href="/contact" className={tierButton}>
            Talk to us
          </SiteLink>
        }
        registerHref="/membership"
        talkHref="/contact"
      />
    </MarketingLayout>
  );
}
