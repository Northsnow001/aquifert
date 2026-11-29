import { Inter, JetBrains_Mono } from "next/font/google";
import "./desk-shortlists.css";

const sans = Inter({ subsets: ["latin"], variable: "--ds-sans" });
const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--ds-mono" });

export function DeskShortlistsShell({ children }: { children: React.ReactNode }) {
  return <div className={`ds ${sans.variable} ${mono.variable}`}>{children}</div>;
}
