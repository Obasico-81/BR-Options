-- Conta Parceiro (divulgação, lives): Pro sem cobrança e sem Asaas. Só se cria à mão, pelo banco:
--   insert into public.assinaturas (user_id, status, pro_ate) values ('<uuid>', 'parceiro', '2099-12-31');
-- O app mostra "Conta Parceiro Vaglio, sem cobrança." e não oferece cancelar; o Asaas nunca mexe nela (sem ids do Asaas).
alter table public.assinaturas drop constraint if exists assinaturas_status_check;
update public.assinaturas set status = 'parceiro' where status = 'interna';
alter table public.assinaturas add constraint assinaturas_status_check
  check (status in ('aguardando', 'teste', 'ativa', 'atrasada', 'cancelada', 'estornada', 'parceiro'));
