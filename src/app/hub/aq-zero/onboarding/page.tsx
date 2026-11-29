import { redirect } from "next/navigation";

export default function OnboardingRedirect() {
  redirect("/hub/aq-zero/preferences");
}
