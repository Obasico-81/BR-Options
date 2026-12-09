-- Programa de pontos do Premium (regras em supabase/functions/_compartilhado/pontos.mjs).
-- A função premiar-mes apura o mês anterior no dia 3 e grava aqui uma linha por conta e mês (a chave impede apurar
-- duas vezes). O app só lê as próprias linhas.
--   status: sem_premio (não chegou à faixa 1), simulado (faixa atingida, Asaas não mexido: PREMIO_ASAAS != aplicar),
--           aplicando, aplicado (cobrança adiada e pro_ate estendido), erro (o Asaas recusou; detalhe.erro)

-- Quando a operação chegou à conta: só conta ponto a operação registrada até 5 dias depois da execução.
alter table public.operacoes add column if not exists criado_em timestamptz not null default now();

create table if not exists public.premios (
  user_id uuid not null references auth.users (id) on delete cascade,
  mes text not null check (mes ~ '^[0-9]{4}-[0-9]{2}$'),
  pontos integer not null,
  faixa integer not null,
  dias integer not null,
  status text not null check (status in ('sem_premio', 'simulado', 'aplicando', 'aplicado', 'erro')),
  detalhe jsonb,
  criado_em timestamptz not null default now(),
  aplicado_em timestamptz,
  primary key (user_id, mes)
);
alter table public.premios enable row level security;
drop policy if exists "premios: dono lê" on public.premios;
create policy "premios: dono lê" on public.premios
  for select to authenticated using ((select auth.uid()) = user_id);
-- sem políticas de escrita: só a função premiar-mes (chave de serviço) grava

-- Agendamento (aplicado à parte, na publicação, porque leva o token): todo dia 3, 12:07 UTC (09:07 em Brasília).
--   create extension if not exists pg_cron; create extension if not exists pg_net;
--   select vault.create_secret('<PREMIO_TOKEN>', 'premio_token');
--   select cron.schedule('premiar-mes', '7 12 3 * *', $$
--     select net.http_post(
--       url := 'https://xoljwckdiedcfoygbiij.supabase.co/functions/v1/premiar-mes',
--       headers := jsonb_build_object('Content-Type', 'application/json',
--         'x-premio-token', (select decrypted_secret from vault.decrypted_secrets where name = 'premio_token')),
--       body := '{}'::jsonb, timeout_milliseconds := 60000) $$);
