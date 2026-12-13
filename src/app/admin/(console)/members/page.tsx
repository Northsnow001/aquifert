import { MembersScreen } from "@/components/admin/members/members-screen";
import { listMembers } from "@/lib/members";
import { getSession } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function MembersPage() {
  const [list, user] = await Promise.all([listMembers(), getSession()]);
  const month = new Date().toISOString().slice(0, 7);
  const joinedThisMonth = list.members.filter((member) => member.createdAt.startsWith(month)).length;
  return (
    <div className="mx-auto max-w-7xl">
      {list.available ? (
        <MembersScreen members={list.members} viewerId={user?.id ?? ""} joinedThisMonth={joinedThisMonth} />
      ) : (
        <div className="rounded-2xl border border-[#f2d9a0] bg-[#fffaf0] px-5 py-4 text-[13.5px] text-[#7a5200]">{list.reason}</div>
      )}
    </div>
  );
}
