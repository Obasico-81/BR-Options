# Gamificação (em stand-by desde 09/12/2026)

Código nesta branch (`gamificacao`), fora da `assinatura` para não ir ao ar num "pode publicar". Para retomar:
`git merge origin/gamificacao` na `assinatura`, ajustar o que está em "Falta" e publicar como de costume.

## Decidido com o dono

- Só operações reais contam (o que o assinante Premium copia e registra como executado na corretora). Sem conta demo:
  o grátis usa o app sem as estratégias para copiar; o Premium recebe as estratégias.
- Pontos por mês, zerando todo dia 1º. Sem ranking.
- Pontos de cada operação real: 100 ao registrar a execução, 50 ao registrar o encerramento, 100 a cada 1× o risco
  ganho (teto 300 por operação); mês com 4+ operações: +200. Só conta operação registrada até 5 dias depois da execução.
- 6 faixas: Bronze 200, Prata 500, Ouro 1.000, Platina 2.000, Rubi 3.500, Diamante 5.000.
- Prêmio não é dinheiro nem dias grátis de Premium. Benefícios cumulativos por faixa (tabela aprovada):
  | Faixa | Benefício |
  |---|---|
  | Bronze | Selo do mês + relatório semanal da Vitrine |
  | Prata | Acesso antecipado às novidades |
  | Ouro | Convite para a live mensal fechada |
  | Platina | Perguntas com prioridade na live + revisão das suas operações |
  | Rubi | Brinde Vaglio a cada trimestre |
  | Diamante | Mentoria individual de 30 min |
- Sem sorteio (exige autorização pela Lei 5.768/71).

## O que já está feito nesta branch

- `supabase/functions/_compartilhado/pontos.mjs`: regras (app e servidor), testes em `testes/pontos_regras.mjs`.
- Tela Operações (`template.html`): grátis vê o programa bloqueado com as faixas; Premium vê pontos do mês, faixa,
  quanto falta, nível, sequência de meses, saída no plano e 9 conquistas (`testes/progresso.js`).
- Simuladas encerradas gravam o resultado final na operação (`o.fim`), em vez de depender dos preços publicados.
- Servidor (não aplicado em produção): migration `20261209130000_programa_pontos.sql` (operacoes.criado_em e
  tabela premios) e função `premiar-mes` (apuração no dia 3 por pg_cron).

## Falta

- Trocar os dias grátis pelos benefícios da tabela: `FAIXAS` sem `dias` e com o benefício; textos da tela; a função
  `premiar-mes` sem nada de Asaas (só apura e grava a faixa de cada conta).
- Decidir como a equipe recebe, todo mês, quem chegou a cada faixa (o app não tem área administrativa; e-mail para
  contato@vaglio.com.br foi recusado por ora) e como a pessoa recebe o convite da live / agenda a mentoria.
- Revisão jurídica (CVM e promoção comercial) do programa.
