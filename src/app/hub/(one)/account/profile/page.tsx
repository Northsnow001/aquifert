import { DeleteAccount } from "@/components/hub/delete-account";
import { ProfileForm } from "@/components/hub/profile-form";
import { isAdminUser } from "@/lib/admin-access";
import { getSession } from "@/lib/session";
import { redirect } from "next/navigation";
import { pageHeading } from "@/lib/site-content/page-heading";

export default async function ProfilePage({
  searchParams,
}: {
  searchParams: Promise<{ saved?: string }>;
}) {
  const user = await getSession();
  if (!user) redirect("/login");
  const params = await searchParams;
  return (
    <div className="flex max-w-3xl flex-col gap-5">
      <ProfileForm user={user} saved={params.saved === "1"} title={(await pageHeading("hubProfile")).title} />
      <DeleteAccount email={user.email} admin={isAdminUser(user)} />
    </div>
  );
}
