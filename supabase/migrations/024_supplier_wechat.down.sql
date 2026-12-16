-- Rollback for 024_supplier_wechat.sql. Leaves trade_suppliers rows in place.

drop table if exists public.trade_supplier_audit;
drop table if exists public.trade_wechat_conversations;
drop table if exists public.trade_supplier_capabilities;
