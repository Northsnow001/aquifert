"use client";

import NextLink from "next/link";
import { usePathname, useRouter, useSearchParams as useNextSearch } from "next/navigation";
import type { ReactNode } from "react";

const BASE = "/hub/tools/analytics";

function relative(pathname: string) {
  if (!pathname.startsWith(BASE)) return pathname || "/";
  const rest = pathname.slice(BASE.length);
  return rest === "" ? "/" : rest;
}

export function useLocation() {
  const pathname = usePathname() ?? BASE;
  const search = useNextSearch();
  const query = search?.toString() ?? "";
  return { pathname: relative(pathname), search: query ? `?${query}` : "" };
}

export function useNavigate() {
  const router = useRouter();
  return (to: string) => {
    const [path, query] = to.split("?");
    const next = path.startsWith(BASE) ? path : `${BASE}${path === "/" ? "" : path}`;
    router.push(query ? `${next}?${query}` : next);
  };
}

export function useParams() {
  const { pathname } = useLocation();
  const country = pathname.match(/^\/country\/([^/]+)/);
  const tracker = pathname.match(/^\/tracker\/([^/]+)/);
  return {
    name: country ? decodeURIComponent(country[1]) : undefined,
    country: tracker ? decodeURIComponent(tracker[1]) : undefined,
  };
}

export function useSearchParams(): [
  URLSearchParams,
  (next: URLSearchParams | ((current: URLSearchParams) => URLSearchParams), opts?: { replace?: boolean }) => void,
] {
  const router = useRouter();
  const pathname = usePathname() ?? BASE;
  const current = useNextSearch();
  const params = new URLSearchParams(current?.toString() ?? "");
  const setSearchParams = (next: URLSearchParams | ((value: URLSearchParams) => URLSearchParams), opts?: { replace?: boolean }) => {
    const resolved = typeof next === "function" ? next(new URLSearchParams(current?.toString() ?? "")) : next;
    const query = resolved.toString();
    const url = query ? `${pathname}?${query}` : pathname;
    if (opts?.replace) router.replace(url);
    else router.push(url);
  };
  return [params, setSearchParams];
}

export function NavLink({
  to,
  end,
  className,
  children,
}: {
  to: string;
  end?: boolean;
  className?: string | ((state: { isActive: boolean }) => string);
  children: ReactNode;
}) {
  const { pathname } = useLocation();
  const path = to.split("?")[0];
  const isActive = end ? pathname === path : pathname === path || pathname.startsWith(`${path}/`);
  const cls = typeof className === "function" ? className({ isActive }) : className;
  const href = `${BASE}${path === "/" ? "" : path}`;
  return (
    <NextLink href={href} className={cls}>
      {children}
    </NextLink>
  );
}

export function Navigate({ to }: { to: string }) {
  const navigate = useNavigate();
  navigate(to);
  return null;
}

export function Outlet() {
  return null;
}

export function Route() {
  return null;
}

export function Routes({ children }: { children?: ReactNode }) {
  return children ?? null;
}
