import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { DEMO_COOKIE, DEV_LOGIN, DEV_USER } from "@/lib/dev-access";

export async function GET(request: Request) {
  if (!DEV_LOGIN) return new NextResponse(null, { status: 404 });
  const requested = new URL(request.url).searchParams.get("redirect_to");
  const to = requested && requested.startsWith("/") && !requested.startsWith("//") && requested !== "/" ? requested : "/hub";
  const jar = await cookies();
  jar.set(DEMO_COOKIE, JSON.stringify(DEV_USER), { path: "/", httpOnly: true, sameSite: "lax" });
  return NextResponse.redirect(new URL(to, request.url), 303);
}
