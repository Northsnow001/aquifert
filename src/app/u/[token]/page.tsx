import { headers } from "next/headers";
import { PublicUpload } from "@/components/trade-book/upload";
import { priceLine } from "@/lib/trade-book/rules";
import { resolveUploadLink } from "@/lib/trade-book/service";
import { readTradeBook } from "@/lib/trade-book/store";
import { allowPublicHit } from "@/lib/trade-book/tokens";

export const dynamic = "force-dynamic";

export default async function UploadPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const list = await headers();
  const ip = list.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (!allowPublicHit(`page:${ip}`, 40)) {
    return <main style={{ maxWidth: 640, margin: "48px auto", fontFamily: "Inter, sans-serif" }}><h1>Please wait a moment</h1><p>Too many requests. Try again shortly, or email trade operations.</p></main>;
  }
  const book = await readTradeBook();
  const resolved = resolveUploadLink(book, token);
  if (!resolved.ok) {
    return (
      <main style={{ maxWidth: 640, margin: "48px auto", padding: 24, fontFamily: "Inter, sans-serif", color: "#13263a" }}>
        <img src="/brand/logo-v2.png" alt="Aquifert" height={28} />
        <h1>This upload link cannot be used</h1>
        <p>{resolved.reason}</p>
        <p>Contact Aquifert Trade Operations if you still need to send documents.</p>
      </main>
    );
  }
  const party = resolved.link.counterparty;
  const who = party === "buyer" ? resolved.trade.buyer : resolved.trade.supplier;
  const terms = party === "buyer"
    ? `${resolved.trade.quantityMt.toLocaleString("en-GB")} MT · ${priceLine(resolved.trade.offer.sellPrice, resolved.trade.offer.currency, resolved.trade.offer.sellIncoterm)} · ${resolved.trade.shipmentWindow}`
    : `${resolved.trade.quantityMt.toLocaleString("en-GB")} MT · ${priceLine(resolved.trade.offer.buyPrice, resolved.trade.offer.currency, resolved.trade.offer.buyIncoterm)} · ${resolved.trade.shipmentWindow}`;
  return (
    <PublicUpload
      token={token}
      tradeRef={resolved.trade.ref}
      product={resolved.trade.specification || resolved.trade.product}
      terms={terms}
      party={party}
      contact={who.contact}
      company={who.company}
      expires={new Date(resolved.link.expiresAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}
      documents={resolved.documents.map((doc) => ({ id: doc.id, name: doc.name }))}
    />
  );
}
