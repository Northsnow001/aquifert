import { PasswordForm } from "@/components/hub/password-form";
import { pageHeading } from "@/lib/site-content/page-heading";

export default async function PasswordPage() {
  const heading = await pageHeading("hubPassword");
  return <PasswordForm title={heading.title} description={heading.description} />;
}
