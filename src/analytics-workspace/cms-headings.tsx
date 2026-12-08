"use client";

import { createContext, useContext, type ReactNode } from "react";
import type { CmsHeading } from "@/components/cms-preview";

const CmsHeadingMap = createContext<Record<string, CmsHeading>>({});
const CmsSectionsMap = createContext<Record<string, Record<string, Record<string, string>>>>({});
const CmsActiveHeading = createContext<CmsHeading | null>(null);
const CmsActiveSections = createContext<Record<string, Record<string, string>>>({});

export function CmsHeadingMapProvider({ value, sections = {}, children }: { value: Record<string, CmsHeading>; sections?: Record<string, Record<string, Record<string, string>>>; children: ReactNode }) {
  return (
    <CmsHeadingMap.Provider value={value}>
      <CmsSectionsMap.Provider value={sections}>{children}</CmsSectionsMap.Provider>
    </CmsHeadingMap.Provider>
  );
}

export function CmsActiveHeadingProvider({ route, children }: { route: string; children: ReactNode }) {
  const map = useContext(CmsHeadingMap);
  const sections = useContext(CmsSectionsMap);
  return (
    <CmsActiveHeading.Provider value={map[route] ?? null}>
      <CmsActiveSections.Provider value={sections[route] ?? {}}>{children}</CmsActiveSections.Provider>
    </CmsActiveHeading.Provider>
  );
}

export function useActiveSections() {
  return useContext(CmsActiveSections);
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
