import { PasswordForm } from "@/components/hub/password-form";
import { TwoFactorSetting } from "@/components/hub/two-factor-setting";
import { getSession } from "@/lib/session";
import { getSiteContent } from "@/lib/site-content/store";

export default async function PasswordPage() {
  const [content, user] = await Promise.all([getSiteContent(), getSession()]);
  const heading = content.hubPassword;
  return (
    <>
      <PasswordForm title={heading.heading.title} description={heading.heading.description} labels={heading.form} />
      <TwoFactorSetting enabled={user?.emailTwoFactor === true} />
    </>
  );
}
