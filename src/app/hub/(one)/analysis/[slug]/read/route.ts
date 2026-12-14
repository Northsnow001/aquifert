import { isAdminUser } from "@/lib/admin-access";
import { recordAnalysisRead } from "@/lib/analysis-reads/store";
import { getAqModules, publishedAnalysis } from "@/lib/aq-modules/store";
import { getSession } from "@/lib/session";

let warned = false;

/** A signed-in member opened a published AQ View note. One person is counted once. */
export async function POST(_request: Request, ctx: { params: Promise<{ slug: string }> }) {
  const { slug } = await ctx.params;
  const user = await getSession();
  if (!user) return new Response(null, { status: 401 });
  const note = publishedAnalysis(await getAqModules()).find((item) => item.slug === slug);
  if (!note) return new Response(null, { status: 404 });
  try {
    await recordAnalysisRead({ userId: user.id, noteId: note.id, admin: isAdminUser(user) });
    return Response.json({ ok: true });
  } catch (error) {
    if (!warned) {
      warned = true;
      console.error("[analysis-reads]", error instanceof Error ? error.message : error);
    }
    return new Response(null, { status: 503 });
  }
}
