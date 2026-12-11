import type { Metadata } from "next";
import { Suspense } from "react";
import Login from "@/marketing/pages/Login";
import { getSiteContent } from "@/lib/site-content/store";

export const metadata: Metadata = {
  title: "Sign in | Aquifert",
  robots: { index: false },
};

export default async function LoginPage() {
  const content = await getSiteContent();
  return (
    <Suspense>
      <Login subtitle={content.signIn.intro.subtitle} />
    </Suspense>
  );
}
