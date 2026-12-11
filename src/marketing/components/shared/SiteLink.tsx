"use client";

import type { AnchorHTMLAttributes, ReactNode } from "react";
import { Link, NavLink } from "@/marketing/router";

const isSitePath = (href: string) => href.startsWith("/") && !href.startsWith("//");

/** A saved waitlist address, including a relative "join", opens the registration page. */
function waitlistHref(href: string) {
  const value = href.trim();
  const query = value.includes("?") ? value.slice(value.indexOf("?")) : "";
  const path = value.split(/[?#]/)[0].replace(/\/$/, "");
  if (path === "join" || path === "./join" || path === "/join" || path === "/plans/join" || path === "/hub/plans/join" || path === "plans/join") {
    return `/hub/plans/join${query}`;
  }
  return value;
}

/** A link whose address comes from the content editor: site pages route in-app, web addresses open in a new tab. */
export function SiteLink({ href, ...rest }: Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href"> & { href: string }) {
  const target = waitlistHref(href);
  if (isSitePath(target)) return <Link to={target} {...rest} />;
  if (/^https?:\/\//i.test(target)) return <a href={target} target="_blank" rel="noopener noreferrer" {...rest} />;
  return <a href={target} {...rest} />;
}

/** A menu link from the content editor; only site pages can be the current page. */
export function SiteNavLink({ href, className, children }: { href: string; className: (active: boolean) => string; children: ReactNode }) {
  if (isSitePath(href)) {
    return (
      <NavLink to={href} className={({ isActive }) => className(isActive)}>
        {children}
      </NavLink>
    );
  }
  return (
    <SiteLink href={href} className={className(false)}>
      {children}
    </SiteLink>
  );
}
