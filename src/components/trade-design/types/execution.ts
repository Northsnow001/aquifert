import type { AuditEvent, Channel, Sampleable } from './common';
import type { TrackerStepNumber } from './tracker';

export type CopyStatus =
  | 'sent' | 'accepted' | 'received' | 'ready' | 'draft' | 'waiting' | 'requested' | 'after_loading' | 'not_for_party' | 'not_needed';

export type DocGroupKey = 'contract' | 'supplier' | 'quality' | 'shipping';

export interface PartyCopy {
  status: CopyStatus;
  note: string;
}

export interface ExecutionDocument {
  id: string;
  group: DocGroupKey;
  name: string;
  reference: string;
  format: 'PDF' | 'EML';
  madeBy: string;
  buyerCopy: PartyCopy;
  supplierCopy: PartyCopy;
  /** Linked certificate (COA/COO/TDS) whose approval unlocks the buyer copy. */
  certificate?: CertificateType;
  buyerVisible: boolean;
  href?: string | null;
}

export interface ExecutionRow extends Sampleable {
  id: string;
  reference: string;
  product: string;
  route: string;
  buyerName: string;
  buyerDocs: { sent: number; total: number };
  supplierDocs: { sent: number; total: number };
  certificates: { type: CertificateType; state: CertificateState }[];
  trackerStep: TrackerStepNumber;
  nextAction: string;
}

export type CertificateType = 'COA' | 'COO' | 'TDS' | 'FINAL_COA' | 'FINAL_TDS';
export type CertificateState = 'not_uploaded' | 'to_review' | 'approved';
export type RedactionAction = 'remove' | 'replace' | 'keep';

export interface RedactionRule {
  key: string;
  label: string;
  action: RedactionAction;
  /** Test results, issuing lab, country of origin: always kept. */
  locked: boolean;
}

export interface CertificateField {
  label: string;
  value: string;
  /** The redaction rule this field follows. */
  rule?: string;
  replacement?: string;
}

export interface CertificateResult {
  parameter: string;
  method: string;
  specification: string;
  result: string;
}

export interface Certificate {
  type: CertificateType;
  name: string;
  fileName: string;
  title: string;
  official: boolean;
  fields: CertificateField[];
  results: CertificateResult[];
  rules: RedactionRule[];
  footer: string;
}

export interface Cadence {
  id: 'supplier' | 'buyer';
  title: string;
  to: string;
  frequency: string;
  frequencies: string[];
  enabled: boolean;
  nextRun: string;
  subject: string;
  body: string;
  /** Buyer updates also go out on every tracker step change. */
  onStepChange: boolean;
  /** Buyer cadence is fixed policy: every 2 days. */
  locked: boolean;
}

export interface InboundReply {
  id: string;
  from: 'supplier' | 'buyer';
  name: string;
  initials: string;
  channel: Extract<Channel, 'Email' | 'WeChat'>;
  at: string;
  text: string;
  action: string;
}

export interface ExecutionTrade {
  id: string;
  reference: string;
  title: string;
  subtitle: string;
  /** Used in email subjects, e.g. "DAP 780 MT". */
  shortLabel: string;
  buyerPricePerMT: number;
  /** Desk only. */
  supplierCostPerMT: number;
  buyer: { name: string; email: string; initials: string };
  supplier: { name: string; email: string; initials: string };
  trackerStep: TrackerStepNumber;
  documents: ExecutionDocument[];
  certificates: Certificate[];
  approved: Partial<Record<CertificateType, boolean>>;
  uploaded: Partial<Record<CertificateType, boolean>>;
  cadences: Cadence[];
  replies: InboundReply[];
  history: AuditEvent[];
}
