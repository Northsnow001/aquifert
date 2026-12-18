-- Revert only if no FINAL_COA or FINAL_TDS rows remain.

alter table public.trade_certificates drop constraint if exists trade_certificates_cert_type_check;
alter table public.trade_certificates
  add constraint trade_certificates_cert_type_check
  check (cert_type in ('COA', 'COO', 'TDS'));
