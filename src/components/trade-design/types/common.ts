export type Channel = 'WeChat' | 'WhatsApp' | 'Email' | 'System' | 'Desk';
export type Incoterm = 'FOB' | 'CFR' | 'CIF' | 'FCA' | 'DAP';

/** Two stages only. A trade moves to execution when the buyer accepts the firm offer. */
export type TradeStage = 'close_trade' | 'trade_execution';

/** Data flagged as sample is for design review only and must never ship. */
export interface Sampleable {
  sample?: boolean;
}

export interface AuditEvent {
  id: string;
  at: string;
  channel: Channel;
  actor: string;
  what: string;
  detail?: string;
  /** e.g. Documents, Certificates, Tracking, Close trade */
  area?: string;
  /** Marks the event as done/highlighted on the timeline. */
  highlight?: boolean;
  sample?: boolean;
}
