import { DocumentStudioSetup } from "@/components/admin/document-studio/setup";
import { readStudioSetup } from "@/lib/document-studio/setup-store";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

export default async function DocumentStudioSetupPage() {
  const setup = await readStudioSetup();
  return <DocumentStudioSetup setup={setup} />;
}
