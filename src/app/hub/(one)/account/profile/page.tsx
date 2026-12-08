import { DeleteAccount } from "@/components/hub/delete-account";
import { ProfileForm } from "@/components/hub/profile-form";
import { isAdminUser } from "@/lib/admin-access";
import { getSession } from "@/lib/session";
import { redirect } from "next/navigation";
import { getSiteContent } from "@/lib/site-content/store";

export default async function ProfilePage({
  searchParams,
}: {
  searchParams: Promise<{ saved?: string }>;
}) {
  const user = await getSession();
  if (!user) redirect("/login");
  const [params, profile] = await Promise.all([searchParams, getSiteContent().then((site) => site.hubProfile)]);
  return (
    <div className="flex max-w-3xl flex-col gap-5">
      <ProfileForm user={user} saved={params.saved === "1"} title={profile.heading.title} labels={profile.form} />
      <DeleteAccount email={user.email} admin={isAdminUser(user)} copy={profile.remove} />
    </div>
  );
}
