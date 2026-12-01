"use client";

import { createContext, useContext, type ReactNode } from "react";

export type ChoiceLists = {
  biz?: string[];
  ctry?: string[];
  orig?: string[];
  reg?: string[];
  port?: string[];
  top?: string[];
  freq?: string[];
};

const ChoiceListContext = createContext<ChoiceLists | null>(null);

export function ChoiceListProvider({ lists, children }: { lists: ChoiceLists; children: ReactNode }) {
  return <ChoiceListContext.Provider value={lists}>{children}</ChoiceListContext.Provider>;
}

export function useChoiceLists() {
  return useContext(ChoiceListContext);
}
