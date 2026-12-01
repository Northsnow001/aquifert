import type { AuditEvent, CertificateType, RedactionAction } from "@/components/trade-design/types";

/** The actions the design screens call. The app wires these to the real desk actions. */
export type ExecutionActions = {
  toggleVisible: (docId: string) => void;
  showAllReady: () => void;
  approve: (cert: CertificateType) => void;
  upload: (cert: CertificateType, file?: File) => void;
  request: (cert: CertificateType) => void;
  setRule: (cert: CertificateType, key: string, action: RedactionAction) => void;
  moveStep: (by: 1 | -1) => void;
  setCadence: (id: "supplier" | "buyer", patch: { enabled?: boolean; frequency?: string }) => void;
  log: (event: Omit<AuditEvent, "id">) => void;
  deliver: (input: { recipient: "buyer" | "supplier"; to: string; subject: string; body: string; ids: string[] }) => void;
};
