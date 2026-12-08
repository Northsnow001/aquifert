import { PasswordForm } from "@/components/hub/password-form";
import { getSiteContent } from "@/lib/site-content/store";

export default async function PasswordPage() {
  const heading = (await getSiteContent()).hubPassword;
  return <PasswordForm title={heading.heading.title} description={heading.heading.description} labels={heading.form} />;
}
