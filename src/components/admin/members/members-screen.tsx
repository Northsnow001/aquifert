"use client";

import { useState } from "react";
import { CreateMemberForm } from "@/components/admin/members/create-member-form";
import { MembersDirectory } from "@/components/admin/members/members-directory";
import { btnPrimary, PageHeader } from "@/components/admin/ui";
import type { MemberRow } from "@/lib/members";

/** The list is the page. Creating an account is one action, opened when it is needed. */
export function MembersScreen({ members, viewerId, joinedThisMonth }: { members: MemberRow[]; viewerId: string; joinedThisMonth: number }) {
  const [open, setOpen] = useState(false);
  const count = members.length.toLocaleString();
  const fresh = joinedThisMonth ? ` · ${joinedThisMonth} joined this month` : "";

  return (
    <>
      <PageHeader
        title="Members"
        description={`${count} members${fresh}. Change a plan or grant admin from a row.`}
        actions={
          <button type="button" className={btnPrimary} aria-expanded={open} onClick={() => setOpen((value) => !value)}>
            {open ? "Close form" : "Create account"}
          </button>
        }
      />
      {open ? <CreateMemberForm onClose={() => setOpen(false)} /> : null}
      <MembersDirectory members={members} viewerId={viewerId} />
    </>
  );
}
