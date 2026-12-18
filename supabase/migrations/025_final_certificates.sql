-- Final TDS and Final COA sit beside the typical certificates. Additive.
-- Safe to run more than once.

alter table public.trade_certificates drop constraint if exists trade_certificates_cert_type_check;
alter table public.trade_certificates
  add constraint trade_certificates_cert_type_check
  check (cert_type in ('COA', 'COO', 'TDS', 'FINAL_COA', 'FINAL_TDS'));
