"use client";

import { createContext, useContext, type ReactNode } from "react";
import type { CmsHeading } from "@/components/cms-preview";

const CmsHeadingMap = createContext<Record<string, CmsHeading>>({});
const CmsActiveHeading = createContext<CmsHeading | null>(null);

export function CmsHeadingMapProvider({ value, children }: { value: Record<string, CmsHeading>; children: ReactNode }) {
  return <CmsHeadingMap.Provider value={value}>{children}</CmsHeadingMap.Provider>;
}

export function CmsActiveHeadingProvider({ route, children }: { route: string; children: ReactNode }) {
  const map = useContext(CmsHeadingMap);
  return <CmsActiveHeading.Provider value={map[route] ?? null}>{children}</CmsActiveHeading.Provider>;
}

export function useActiveCmsHeading() {
  return useContext(CmsActiveHeading);
}

export function analyticsRouteKey(pathname: string) {
  if (pathname === "/" || pathname === "") return "/";
  if (pathname.startsWith("/tracker")) return "/tracker";
  if (pathname === "/freight" || pathname === "/exporters" || pathname === "/importers" || pathname === "/prices") return pathname;
  return "";
}
