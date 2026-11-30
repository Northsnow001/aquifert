-- Rollback for 023_trade_execution.sql. Drops only the tables that migration added.

drop table if exists public.trade_doc_sends;
drop table if exists public.trade_summaries;
drop table if exists public.trade_audit_events;
drop table if exists public.trade_certificates;
drop table if exists public.trade_doc_visibility;
drop table if exists public.trade_tracker_events;
drop table if exists public.trade_stages;
