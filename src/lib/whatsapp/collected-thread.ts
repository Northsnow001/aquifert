import "server-only";

import { dataClient } from "@/lib/data/db";
import { recordWhatsAppLine } from "@/lib/trade/store";

const MARKER = "SM6d64f0aaff4ff1421e62519d363bf150";

/** RFQ#115 was collected before WhatsApp lines were saved. One repair, then the marker stops it. */
const COLLECTED: Array<{ phone: string; direction: "in" | "out"; body: string; at: string; sid: string }> = [
  { phone: "+2349022834241", direction: "in", body: "hi", at: "2026-12-09T04:09:52.944Z", sid: "SM954b5f0a48d1def1a8272d586530501f" },
  { phone: "+2349022834241", direction: "out", body: "Hi Daniel. What fertiliser are you looking to cover today?", at: "2026-12-09T04:09:59.000Z", sid: "SM39b7fc59406d2a413d4fd79561eb947a" },
  { phone: "+2349022834241", direction: "in", body: "dap7", at: "2026-12-09T04:10:42.980Z", sid: "SM0f51abc96df555070ec328768a7bb6ff" },
  { phone: "+2349022834241", direction: "out", body: "DAP7 received. What quantity in MT are you looking for?", at: "2026-12-09T04:10:48.000Z", sid: "SM313da8f92dfa1b869fcf0e1e0935ce62" },
  { phone: "+2349022834241", direction: "in", body: "500", at: "2026-12-09T04:11:06.084Z", sid: "SMef77d23eb31d6b6186abb90df8e57b20" },
  { phone: "+2349022834241", direction: "out", body: "500MT received. Any Product specifications for this order?", at: "2026-12-09T04:11:12.000Z", sid: "SM60828d489a823a2f11a71a9f10b5021b" },
  { phone: "+2349022834241", direction: "in", body: "high specs", at: "2026-12-09T04:12:15.317Z", sid: "SM553e334c777d5b384ef5d011d3cffb08" },
  { phone: "+2349022834241", direction: "out", body: "Noted on the high specs. What packing do you require (e.g. 50kg bags, big bags, or bulk)?", at: "2026-12-09T04:12:19.000Z", sid: "SMde102d943f06e07fa9a3c0f5cf222f48" },
  { phone: "+2349022834241", direction: "in", body: "bulk", at: "2026-12-09T04:13:13.583Z", sid: "SM6c6c1d1c9586d9c0bd8ccbeae0ca2f9b" },
  { phone: "+2349022834241", direction: "out", body: "Bulk received. Do you wish to buy FOB or CFR /CIF?", at: "2026-12-09T04:13:17.000Z", sid: "SMbc33a44b363ea2d9532164ed05515cb1" },
  { phone: "+2349022834241", direction: "in", body: "fob", at: "2026-12-09T04:13:38.673Z", sid: "SM2f79f4481a743863e75c49c2187b890f" },
  { phone: "+2349022834241", direction: "out", body: "FOB noted. What is your preferred shipping period or 4-week window for this order?", at: "2026-12-09T04:13:44.000Z", sid: "SM9ed523ab87f04ccd7a4c257c80b1cb17" },
  { phone: "+2349022834241", direction: "in", body: "5weeeks", at: "2026-12-09T04:13:56.802Z", sid: "SM72f7a477f50303cadf4b2b6ad2246376" },
  {
    phone: "+2349022834241",
    direction: "out",
    body: "Thank you. Just to recap your enquiry:\n\n- Product: DAP7\n- Quantity: 500MT\n- Packing: bulk\n- Incoterms/ Port: FOB\n- Shipping window: 5 weeks\n\nIs this correct?",
    at: "2026-12-09T04:14:01.000Z",
    sid: "SMbea3edaa8ed1f019a6544fe81b2681e1",
  },
  { phone: "+2349022834241", direction: "in", body: "yes", at: "2026-12-09T04:14:11.131Z", sid: "SM542da1dba36967f390d2b1fe6b060c43" },
  {
    phone: "+2349022834241",
    direction: "out",
    body: "Thank you for confirming — we have what we need. Your Trade ID is \"rfq#115\", and we’ll come back to you shortly with an indication.",
    at: "2026-12-09T04:14:35.000Z",
    sid: "SM6d64f0aaff4ff1421e62519d363bf150",
  },
];

export async function restoreCollectedWhatsApp(phone: string) {
  const digits = phone.replace(/\D/g, "");
  if (!digits.endsWith("2349022834241")) return;
  const db = dataClient();
  if (!db) return;
  const { data, error } = await db.from("trade_messages").select("id").eq("channel", "whatsapp").contains("payload", { sid: MARKER }).limit(1);
  if (error) {
    console.error("[whatsapp] restore check", error);
    return;
  }
  if (data?.length) return;
  for (const line of COLLECTED) {
    await recordWhatsAppLine(line);
  }
}
