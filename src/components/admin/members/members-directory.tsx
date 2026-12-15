"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Building2, Download, GraduationCap, Landmark, Mail, Search, ShieldBan, ShieldCheck, Trash2, Wifi } from "lucide-react";
import { toast } from "sonner";
import { deleteMemberAction, setMemberAdminAction, setMemberPlanAction } from "@/app/admin/(console)/members/actions";
import { btnGhost, btnSecondary, input } from "@/components/admin/ui";
import { PLAN_LABEL } from "@/lib/aq-modules/types";
import type { Plan } from "@/lib/session-shared";
import { EMAIL_GROUP_LABEL, type EmailGroup, type EmailType } from "@/lib/desk-settings/email-rules";
import type { MemberRow } from "@/lib/members";

type Filter = "all" | EmailType | "admin";

const GROUPS: Record<EmailType, EmailGroup[]> = { work: ["company", "education", "government"], personal: ["webmail", "isp", "disposable"] };
const GROUP_ICON: Record<EmailGroup, typeof Mail> = { company: Building2, education: GraduationCap, government: Landmark, webmail: Mail, isp: Wifi, disposable: Trash2 };
const TYPE_TONE: Record<EmailType, { chip: string }> = {
  work: { chip: "border-[#c9dcf2] bg-[#eef5fd] text-[#1d4f8a]" },
  personal: { chip: "border-[#f2dcae] bg-[#fff8eb] text-[#8a5a00]" },
};

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const day = (iso: string | null) => {
  if (!iso) return "Never";
  const [y, m, d] = iso.slice(0, 10).split("-");
  return `${Number(d)} ${MONTHS[Number(m) - 1]} ${y}`;
};
const squash = (value: string) => value.toLowerCase().replace(/[^a-z0-9]/g, "");
const PAGE = 100;

/** Members grouped by email type, with the companies and providers behind each group. */
export function MembersDirectory({ members, viewerId }: { members: MemberRow[]; viewerId: string }) {
  const [filter, setFilter] = useState<Filter>("all");
  const [group, setGroup] = useState<EmailGroup | null>(null);
  const [query, setQuery] = useState("");
  const [shown, setShown] = useState(PAGE);

  const counts = useMemo(() => {
    const byType: Record<EmailType, number> = { work: 0, personal: 0 };
    const byGroup = Object.fromEntries(Object.keys(EMAIL_GROUP_LABEL).map((key) => [key, 0])) as Record<EmailGroup, number>;
    for (const member of members) {
      byType[member.kind.type] += 1;
      byGroup[member.kind.group] += 1;
    }
    return { byType, byGroup };
  }, [members]);

  /** Work domains with their member count, and a lookup to spot personal-address members whose company already has colleagues here. */
  const companies = useMemo(() => {
    const domains = new Map<string, number>();
    for (const member of members) if (member.kind.type === "work") domains.set(member.kind.domain, (domains.get(member.kind.domain) ?? 0) + 1);
    const byName = new Map<string, string>();
    for (const domain of domains.keys()) {
      const name = squash(domain.split(".")[0]);
      if (name.length >= 3) byName.set(name, domain);
    }
    return { top: [...domains.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])), byName };
  }, [members]);

  const providers = useMemo(() => {
    const tally = new Map<string, number>();
    for (const member of members) if (member.kind.type === "personal") tally.set(member.kind.source, (tally.get(member.kind.source) ?? 0) + 1);
    return [...tally.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  }, [members]);

  const colleagueDomain = (member: MemberRow) => {
    if (member.kind.type !== "personal" || !member.company) return null;
    return companies.byName.get(squash(member.company)) ?? null;
  };

  const rows = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return members.filter((member) => {
      if (filter === "admin" && !member.admin) return false;
      if (filter !== "all" && filter !== "admin" && member.kind.type !== filter) return false;
      if (group && member.kind.group !== group) return false;
      if (!needle) return true;
      return [member.email, member.name, member.company, member.country, member.phone, member.kind.source].some((value) => value.toLowerCase().includes(needle));
    });
  }, [members, filter, group, query]);

  const pick = (next: Filter, nextGroup: EmailGroup | null = null) => {
    setFilter(next);
    setGroup(nextGroup);
    setShown(PAGE);
  };

  const total = members.length;
  const exportType = filter;

  const subgroup = filter === "work" || filter === "personal" ? filter : null;

  return (
    <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_280px]">
        <section className="overflow-hidden rounded-2xl border border-border bg-surface shadow-[0_1px_2px_rgba(26,58,92,0.05)]">
          <div className="flex flex-wrap items-center gap-2 border-b border-border px-4 py-3">
            <div className="grid grid-cols-4 rounded-lg border border-border bg-s2/60 p-0.5" role="tablist" aria-label="Member view">
              {(["all", "work", "personal", "admin"] as const).map((key) => (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={filter === key}
                  onClick={() => pick(key)}
                  className={`rounded-md px-3 py-1 text-[12.5px] font-semibold transition ${filter === key ? "bg-white text-ink shadow-sm" : "text-mid hover:text-ink"}`}
                >
                  {key === "all"
                    ? `All · ${total}`
                    : key === "work"
                      ? `Work · ${counts.byType.work}`
                      : key === "personal"
                        ? `Personal · ${counts.byType.personal}`
                        : `Admins · ${members.filter((member) => member.admin).length}`}
                </button>
              ))}
            </div>
            <label className="relative min-w-[220px] flex-1">
              <span className="sr-only">Search members</span>
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-dim" />
              <input
                className={`${input} h-9 pl-8`}
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value);
                  setShown(PAGE);
                }}
                placeholder="Name, email, phone, company, country or provider"
              />
            </label>
            <a href={`/admin/members/export?type=${exportType}`} className={btnSecondary}>
              <Download className="h-3.5 w-3.5" />
              CSV
            </a>
          </div>
          {subgroup ? (
            <div className="flex flex-wrap items-center gap-1.5 border-b border-border px-4 py-2.5">
              {GROUPS[subgroup].map((key) => {
                const GroupIcon = GROUP_ICON[key];
                const on = group === key;
                const tone = TYPE_TONE[subgroup];
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => (on ? pick(subgroup) : pick(subgroup, key))}
                    aria-pressed={on}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[12px] font-semibold transition ${on ? tone.chip : "border-border bg-white text-mid hover:text-ink"}`}
                  >
                    <GroupIcon className="h-3.5 w-3.5" />
                    {EMAIL_GROUP_LABEL[key]}
                    <span className="font-mono text-[11px] opacity-70">{counts.byGroup[key]}</span>
                  </button>
                );
              })}
            </div>
          ) : null}

          {rows.length ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1120px] text-left text-[13px]">
                <thead className="bg-s2/60 text-[11px] font-semibold uppercase tracking-wide text-dim">
                  <tr>
                    <th className="px-4 py-2.5">Member</th>
                    <th className="px-3 py-2.5">Email type</th>
                    <th className="px-3 py-2.5">Phone</th>
                    <th className="px-3 py-2.5">Company</th>
                    <th className="px-3 py-2.5">Plan</th>
                    <th className="px-3 py-2.5">Joined</th>
                    <th className="px-3 py-2.5">Last sign-in</th>
                    <th className="px-3 py-2.5">Access</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {rows.slice(0, shown).map((member) => {
                    const tone = TYPE_TONE[member.kind.type];
                    const GroupIcon = GROUP_ICON[member.kind.group];
                    const colleague = colleagueDomain(member);
                    return (
                      <tr key={member.id} className="align-top hover:bg-s2/30">
                        <td className="px-4 py-2.5">
                          <p className="font-semibold text-ink">{member.name || member.email.split("@")[0]}</p>
                          <p className="text-[12px] text-mid">{member.email}</p>
                          <p className="mt-0.5 flex flex-wrap gap-1">
                            {member.admin ? (
                              <span className="inline-flex items-center gap-1 rounded bg-[#eef5fd] px-1.5 py-px text-[10.5px] font-semibold text-[#1d4f8a]">
                                <ShieldCheck className="h-3 w-3" /> Admin
                              </span>
                            ) : null}
                            {member.banned ? (
                              <span className="inline-flex items-center gap-1 rounded bg-[#fdf1f1] px-1.5 py-px text-[10.5px] font-semibold text-[#b42318]">
                                <ShieldBan className="h-3 w-3" /> Banned
                              </span>
                            ) : null}
                            {!member.verified ? <span className="rounded bg-s2 px-1.5 py-px text-[10.5px] font-semibold text-dim">Not verified</span> : null}
                          </p>
                        </td>
                        <td className="px-3 py-2.5">
                          <span className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[11.5px] font-semibold ${tone.chip}`}>
                            <GroupIcon className="h-3.5 w-3.5" />
                            {member.kind.type === "work" ? "Work" : "Personal"}
                          </span>
                          <p className="mt-1 text-[11.5px] text-dim">
                            {EMAIL_GROUP_LABEL[member.kind.group]}
                            {member.kind.group === "webmail" ? ` · ${member.kind.source}` : member.kind.type === "work" ? ` · ${member.kind.domain}` : ""}
                          </p>
                        </td>
                        <td className="px-3 py-2.5 whitespace-nowrap text-ink">{member.phone || <span className="text-dim">Not given</span>}</td>
                        <td className="px-3 py-2.5">
                          <p className="text-ink">{member.company || <span className="text-dim">Not given</span>}</p>
                          {member.country ? <p className="text-[12px] text-mid">{member.country}</p> : null}
                          {colleague ? <p className="mt-0.5 text-[11.5px] text-[#1d4f8a]">Colleagues sign in with @{colleague}</p> : null}
                        </td>
                        <td className="px-3 py-2.5 text-ink"><MemberPlan member={member} /></td>
                        <td className="px-3 py-2.5 whitespace-nowrap text-mid">{day(member.createdAt)}</td>
                        <td className="px-3 py-2.5 whitespace-nowrap text-mid">{day(member.lastSignIn)}</td>
                        <td className="px-3 py-2.5">
                          <div className="flex flex-col items-start gap-1">
                            <AdminAccess member={member} viewerId={viewerId} />
                            <DeleteAccount member={member} viewerId={viewerId} />
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="px-5 py-10 text-center text-[13px] text-mid">{total ? "No members match." : "No members yet."}</p>
          )}
          {rows.length > shown ? (
            <div className="border-t border-border px-4 py-3 text-center">
              <button type="button" onClick={() => setShown((current) => current + PAGE)} className="text-[13px] font-semibold text-blue hover:underline">
                Show more ({(rows.length - shown).toLocaleString()} left)
              </button>
            </div>
          ) : null}
        </section>

        <aside className="space-y-4 xl:sticky xl:top-20">
          <Ranked
            title="Companies"
            note="Work domains with the most members."
            empty="No work addresses yet."
            entries={companies.top}
            onPick={(domain) => {
              pick("work");
              setQuery(domain);
            }}
          />
          <Ranked
            title="Personal providers"
            note="Where personal addresses come from."
            empty="No personal addresses yet."
            entries={providers}
            onPick={(source) => {
              pick("personal");
              setQuery(source);
            }}
          />
        </aside>
    </div>
  );
}

function MemberPlan({ member }: { member: MemberRow }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [plan, setPlan] = useState(member.plan);
  const [seen, setSeen] = useState(member.plan);
  if (member.plan !== seen) {
    setSeen(member.plan);
    setPlan(member.plan);
  }
  const label = member.name || member.email;

  const choose = (next: Plan) => {
    if (next === plan || pending) return;
    if (!window.confirm(`Switch ${label} to ${PLAN_LABEL[next]}? They will see that plan's pages and benefits the next time they open the hub. This does not start or cancel a card payment.`)) return;
    const previous = plan;
    setPlan(next);
    start(async () => {
      const result = await setMemberPlanAction({ userId: member.id, plan: next });
      if (!result.ok) {
        setPlan(previous);
        toast.error(result.message);
        return;
      }
      toast.success(`${label} is now on ${PLAN_LABEL[next]}.`);
      router.refresh();
    });
  };

  return (
    <label className="block min-w-[128px]">
      <span className="sr-only">Plan for {label}</span>
      <select
        className={`${input} h-9 py-1 text-[13px]`}
        value={plan}
        disabled={pending}
        onChange={(event) => choose(event.target.value as Plan)}
      >
        {(Object.keys(PLAN_LABEL) as Plan[]).map((item) => (
          <option key={item} value={item}>{PLAN_LABEL[item]}</option>
        ))}
      </select>
    </label>
  );
}

function AdminAccess({ member, viewerId }: { member: MemberRow; viewerId: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const grant = !member.admin;
  const locked = member.lockedAdmin || (!grant && member.id === viewerId);

  const run = () => {
    const label = member.name || member.email;
    if (grant && member.banned) {
      toast.error("Reinstate this member before making them an admin.");
      return;
    }
    if (
      !window.confirm(
        grant
          ? `Make ${label} an admin? They will be able to open the admin console and change desk content.`
          : `Remove admin access for ${label}? They will keep their member account.`,
      )
    ) {
      return;
    }
    start(async () => {
      const result = await setMemberAdminAction({ userId: member.id, admin: grant });
      if (!result.ok) {
        toast.error(result.message);
        return;
      }
      toast.success(grant ? `${label} is now an admin.` : `${label} is no longer an admin.`);
      router.refresh();
    });
  };

  if (member.admin && locked) {
    return <p className="text-[12px] font-semibold text-[#1d4f8a]">{member.lockedAdmin ? "Built-in admin" : "You"}</p>;
  }

  return (
    <button type="button" className={btnGhost} disabled={pending} onClick={run}>
      {pending ? "Saving…" : grant ? "Make admin" : "Remove admin"}
    </button>
  );
}

function DeleteAccount({ member, viewerId }: { member: MemberRow; viewerId: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  if (member.id === viewerId || member.lockedAdmin) return null;

  const run = () => {
    const label = member.email;
    if (member.admin) {
      toast.error("Remove admin access before deleting this account.");
      return;
    }
    if (!window.confirm(`Delete ${label}? Their login is removed and they cannot sign in. This cannot be undone.`)) return;
    start(async () => {
      const result = await deleteMemberAction({ userId: member.id });
      if (!result.ok) {
        toast.error(result.message);
        return;
      }
      toast.success(`${label} has been deleted.`);
      router.refresh();
    });
  };

  return (
    <button type="button" className={`${btnGhost} text-danger hover:text-danger`} disabled={pending} onClick={run}>
      {pending ? "Deleting…" : "Delete"}
    </button>
  );
}

function Ranked({ title, note, empty, entries, onPick }: { title: string; note: string; empty: string; entries: [string, number][]; onPick: (value: string) => void }) {
  const [all, setAll] = useState(false);
  const list = all ? entries : entries.slice(0, 8);
  return (
    <section className="rounded-2xl border border-border bg-surface p-4 shadow-[0_1px_2px_rgba(26,58,92,0.05)]">
      <p className="text-[13px] font-semibold text-ink">{title}</p>
      <p className="text-[12px] text-dim">{note}</p>
      {list.length ? (
        <ul className="mt-2.5 space-y-1">
          {list.map(([name, count]) => (
            <li key={name}>
              <button type="button" onClick={() => onPick(name)} className="flex w-full items-center justify-between gap-2 rounded-md px-2 py-1 text-left text-[12.5px] hover:bg-s2">
                <span className="truncate text-ink">{name}</span>
                <span className="font-mono text-[11.5px] text-mid">{count}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-[12.5px] text-dim">{empty}</p>
      )}
      {entries.length > 8 ? (
        <button type="button" onClick={() => setAll((value) => !value)} className="mt-2 text-[12px] font-semibold text-blue hover:underline">
          {all ? "Show fewer" : `Show all ${entries.length}`}
        </button>
      ) : null}
    </section>
  );
}
