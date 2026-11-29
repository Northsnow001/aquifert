import { CatalogueBoard } from "@/components/aq-zero/portal/catalogue-board";
import { aqZeroGate } from "@/lib/aq-zero/gate";
import { fromMinor } from "@/lib/aq-zero/money";
import { memberProfile } from "@/lib/aq-zero/members";
import { listCatalogueProducts, listLivePrices } from "@/lib/aq-zero/store";
import { welcomeFromAnswers } from "@/lib/aq-zero/welcome";

export const dynamic = "force-dynamic";

export default async function CataloguePage() {
  const { user } = await aqZeroGate("/hub/aq-zero/catalogue");
  const [products, prices, profile] = await Promise.all([listCatalogueProducts(), listLivePrices(), memberProfile(user.id)]);
  const answers = welcomeFromAnswers(profile?.answers);
  const visible = products.filter((product) => product.aqz_visible === true);
  const rows = visible.map((product) => {
    const price = prices.find((row) => String(row.product_id) === String(product.id));
    const currency = String(price?.currency || "USD");
    return {
      id: String(product.id),
      name: String(product.name || ""),
      grade: String(product.grade || ""),
      category: String(product.category || ""),
      origin: String(product.description || ""),
      price: price ? `${currency} ${fromMinor(Number(price.price_minor) || 0, currency).toLocaleString("en-GB", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} / MT` : "No price this week",
    };
  });
  return (
    <section>
      <div className="aqz-eyb">CATALOGUE</div>
      <h2 style={{ fontSize: 32, fontWeight: 800 }}>Products you can follow</h2>
      <p style={{ color: "var(--aqz-muted)", margin: "8px 0 16px" }}>Products the desk has marked visible for AQ Zero, with this week’s published price. No margin is added.</p>
      <CatalogueBoard products={rows} mine={answers.prod} />
    </section>
  );
}
