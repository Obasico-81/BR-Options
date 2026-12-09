-- Acesso de avaliação (testadores do teste de usabilidade): Pro sem cobrança e sem Asaas, por poucos dias. Só se cria
-- à mão, pelo banco, para quem não tem assinatura paga:
--   insert into public.assinaturas (user_id, status, pro_ate)
--   select id, 'avaliacao', current_date + 7 from auth.users where phone = '55DDDNUMERO'
--   on conflict (user_id) do update set status = 'avaliacao', pro_ate = current_date + 7
--   where assinaturas.asaas_assinatura is null;
-- O app mostra "Acesso de avaliação, sem cobrança, até DD/MM/AAAA." e não oferece cancelar. Passado pro_ate, a conta
-- volta ao grátis sozinha, e o teste grátis de 7 dias do Pro continua disponível para ela (teste_ate fica vazio).
alter table public.assinaturas drop constraint if exists assinaturas_status_check;
alter table public.assinaturas add constraint assinaturas_status_check
  check (status in ('aguardando', 'teste', 'ativa', 'atrasada', 'cancelada', 'estornada', 'parceiro', 'avaliacao'));
