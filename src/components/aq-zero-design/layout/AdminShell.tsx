"use client";

import { useState, type ReactNode } from "react";
import { Dialog, DialogContent, DialogTitle } from "@/components/aq-zero-design/ui/dialog";
import { AdminSidebar, type AdminCounts } from "./AdminSidebar";
import { AdminTopbar } from "./AdminTopbar";

/** AQ Zero admin shell: sidebar, top bar and page content. */
export function AdminShell({ user, counts, children }: { user: { name: string; email: string; initial: string }; counts: AdminCounts; children: ReactNode }) {
  const [menuOpen, setMenuOpen] = useState(false);
  return (
    <div className="aq-zero flex min-h-screen bg-[#f4f6f8] text-ink">
      <aside className="sticky top-0 hidden h-screen w-[280px] shrink-0 lg:block"><AdminSidebar user={user} counts={counts} /></aside>
      <Dialog open={menuOpen} onOpenChange={setMenuOpen}>
        <DialogContent className="left-0 top-0 h-full max-w-[300px] translate-x-0 translate-y-0 rounded-none p-0">
          <DialogTitle className="sr-only">Admin navigation</DialogTitle>
          <AdminSidebar user={user} counts={counts} onNavigate={() => setMenuOpen(false)} />
        </DialogContent>
      </Dialog>
      <div className="flex min-w-0 flex-1 flex-col">
        <AdminTopbar onOpenMenu={() => setMenuOpen(true)} />
        <main id="main" className="mx-auto flex w-full max-w-[1400px] flex-col gap-5 px-4 pb-16 pt-6 md:px-8">{children}</main>
      </div>
    </div>
  );
}
