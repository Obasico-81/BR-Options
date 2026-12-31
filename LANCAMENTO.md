# Lançamento do Vaglio

Estado em 31/12/2026 (última publicação: `ccd86d2`, site e APK de produção). Leia este arquivo primeiro ao continuar o trabalho em outra sessão (local ou na nuvem).

## Como o repositório está organizado

| Branch | O que tem |
|---|---|
| `assinatura` | o app (`template.html`, funções do Supabase em `supabase/functions/`, testes em `testes/`) |
| `lp` | as páginas (`lp/`: institucional, `bolsa-brasileira/` = campanha, `instalar/`) |
| `lancamento` | junta `assinatura` + `lp` + `main` (dados do dia). É daqui que se publica. |
| `main` | o que está no ar. O workflow noturno grava nela os "Dados do pregão AAAA-MM-DD". |

Mudança no app: commit em `assinatura` → merge em `lancamento`. Mudança nas páginas: commit em `lp` → merge em
`lancamento`. Antes de publicar: `git merge origin/main` no `lancamento` (traz os dados do dia).

**Publicar** (só com o "pode publicar" do dono): levar `lancamento` para `main` (fast-forward:
`git push origin lancamento:main`) e disparar *Atualizar dados e publicar o app* (`atualizar.yml`, Actions → Run
workflow). O push também dispara o *App nativo* (APK de produção) e os testes. Conferir no ar: `/`,
`/bolsa-brasileira/`, `/instalar/`, `/app/`.

**Gerar e testar localmente:** `python build.py && python build_pwa.py` (app em `pwa/`), `python build_site.py`
(site completo em `site/`, precisa de `pip install segno==1.6.6`). Testes: `node testes/assinatura.js`,
`node testes/site.js`, `node testes/smoke.js "$PWD/pwa/index.html"` etc. (lista completa em
`.github/workflows/testes.yml`; precisam de `npm install playwright` e do Chromium do Playwright).

## No ar

- **vaglio.com.br** (Cloudflare, só DNS; GitHub Pages com HTTPS). `/` institucional · `/bolsa-brasileira/` campanha
  · `/instalar/` · `/app/` o app. A raiz manda para `/app/` quem chega com parâmetro do app ou pelo app instalado.
- **APK de produção** (`br.com.vaglio.app`, chave de produção nos segredos do GitHub) em
  `releases/download/android/vaglio.apk`.
- **Tempo real "Em breve"** no que depende do fornecedor de dados. Com o fornecedor ligado, desfazer os commits
  "LPs: tempo real marcado como Em breve" (`lp`) e "Pro: em breve…" (`assinatura`) e devolver ao rodapé a frase
  "No Pro, cotações da B3 em tempo real, por distribuidor autorizado."
- Correção de 23/11: na tela do Pro, o erro do pagamento aparece acima do botão (antes a tela pulava para o topo e
  parecia voltar ao Início).
- **`?plano=pro`** (no ar): o app abre direto na tela do Pro (sem conta, pede para entrar e volta ao Pro). Nas duas
  páginas, "Testar 7 dias grátis" leva a `https://vaglio.com.br/app/?plano=pro` em qualquer aparelho.
- **Assinar pelo APK** (no ar em 25/11, no site e no APK de produção): o Capacitor manda o checkout do Asaas para o navegador do celular (endereço fora do
  app vira `ACTION_VIEW`); antes o app ficava parado em "Abrindo o pagamento…" e não conferia a assinatura na volta.
  Agora o botão é liberado, a tela avisa para voltar depois de pagar e o app confere a assinatura a cada 3 s (até
  5 min, e de novo ao voltar ao app). No navegador sem conta, a volta do pagamento (`?assinatura=ok`) diz para voltar
  ao app do celular. Testes em `testes/assinatura.js` (APK simulado). Falta conferir num celular com o APK de
  produção (baixar de novo o `vaglio.apk`): assinar e cancelar em seguida, como no teste de 25/11.

## Asaas: produção ligada (25/11/2026)

A configuração inicial tinha sido feita na conta **sandbox** (sandbox.asaas.com, testes); a conta de **produção**
(www.asaas.com, conta separada) foi criada e ligada em 25/11. Segredos no Supabase (Edge Functions → Secrets):
`ASAAS_API_KEY` (chave de produção, `$aact_prod_…`), `ASAAS_WEBHOOK_TOKEN` (o mesmo token do webhook "Vaglio" da
conta de produção), `ASAAS_AMBIENTE=producao` (digest `9ed87f9b8b22…`), `APP_URL=https://vaglio.com.br/app/`
(digest `776fe7a847cf…`). Site da conta no Asaas: `https://vaglio.com.br`.

Teste real em 25/11, com cartão, plano anual: `assinar` abriu o checkout em asaas.com; avisos recebidos com 200
(CHECKOUT_CREATED, PAYMENT_CREATED de R$ 479 pendente para 01/12, CHECKOUT_PAID, SUBSCRIPTION_CREATED); assinatura em
`teste` até 01/12. Cancelado em Ajustes: SUBSCRIPTION_DELETED e PAYMENT_DELETED (a cobrança de 01/12 saiu), status
`cancelada`. Pix testado depois, com outra conta (ver "Marca e dados legais").

Erros do Asaas já vistos e o que significam (log da função `assinar` no Supabase): `invalid_environment` = chave de
um ambiente e `ASAAS_AMBIENTE` do outro; `invalid_access_token` = chave inválida (colada incompleta, sem o `$`, ou
desativada). `asaas-webhook` com 401 = token do webhook no Asaas diferente de `ASAAS_WEBHOOK_TOKEN`; corrigido o
token, reativar a fila do webhook no Asaas se ela tiver sido pausada.

## Marca e dados legais (25/11/2026)

- **E-mail:** `contato@vaglio.com.br` funciona pelo Email Routing da Cloudflare (encaminha para o e-mail do dono,
  verificado). Para isso saíram do DNS o MX nulo (`0 .`) e o TXT `v=spf1 -all`, que recusavam todo e-mail; o
  `_dmarc` (`p=reject`) ficou.
- **Asaas:** e-mail comercial trocado para `contato@vaglio.com.br` e logo do Vaglio enviado para a fatura (os dois
  passam por análise do Asaas). O nome da empresa e o CNPJ não saem da fatura (regra do Asaas). Para aparecer
  "Vaglio" no lugar da razão social: registrar Vaglio como nome fantasia do CNPJ na Receita (contador) e ativar no
  Asaas. Separação completa só com CNPJ próprio do Vaglio. Checkout transparente foi descartado: não esconde a
  empresa (Pix e fatura do cartão mostram quem recebe) e faria o cartão passar pelos servidores do Vaglio (PCI).
- **Textos legais publicados:** Termos e Política de privacidade com o responsável (Excel Solutions, CNPJ,
  endereço) e `contato@vaglio.com.br` (`textos/contato.json`), descrevendo conta por celular, sincronização,
  assinatura pelo Asaas e direitos da LGPD; rodapé das três páginas com nome empresarial, CNPJ e endereço (Decreto
  7.962/2013). Falta a revisão jurídica.
- **Testes do Pix e do cartão em produção (25/11):** as duas contas de teste estão canceladas.

## Feito em 07–09/12/2026 (na sessão da atualização noturna, por engano)

- **Supabase estava pausado** (plano grátis) em 09/12: login, sincronização, assinatura e webhook do Asaas fora do ar.
  Reativado pelo painel do Supabase. Conferir no Asaas se a fila do webhook "Vaglio" foi pausada nesse período.
- **Conta Parceiro** (no ar): status `parceiro` em `assinaturas` = Pro sem cobrança, sem Asaas (migration
  `20261209120000_assinatura_parceiro.sql`; função `assinar` atualizada). Em Ajustes: "Conta Parceiro Vaglio, sem
  cobrança." Há uma conta Parceiro até 31/12/2099, para lives de divulgação (quem é: tabela `assinaturas` no Supabase; este
  repositório é público, então nome, telefone e e-mail de pessoas não entram aqui).
  Para criar outra: a pessoa entra uma vez no app e
  `insert into assinaturas (user_id, status, pro_ate) values ('<uuid>', 'parceiro', '2099-12-31')`.
- **Atualização noturna:** o agendamento das 01:17 UTC passou para 01:47 UTC (o das 12:17 continua).
- **Gamificação em stand-by:** branch `gamificacao`, com `GAMIFICACAO.md` (decisões do dono e o que falta). Fora da
  `assinatura` para não ir ao ar.
- **Tempo real em stand-by:** o app já tem a fonte trocável (`aovivo.js`); falta a ponte no servidor (credencial do
  fornecedor não pode ir para o celular; Railway sugerido) e a fonte remota no app. Pendente: fornecedor, escopo
  (só acompanhar as abertas, ou também a montagem ao vivo) e hospedagem.
- **Próximo: teste de usabilidade.** O `teste-usuarios/ROTEIRO.md` é de 25/11 e está desatualizado (sem login por SMS,
  Premium, APK de produção, Vitrine, perfis). Proposta: trilha grátis para todos e trilha Premium (testadores como Conta
  Parceiro por 30 dias), formulário de respostas num lugar só e guia para quem conduz. Pendente com o dono: acesso
  Premium dos testadores, quantas pessoas e de que perfil, ao vivo ou sozinhos.

## Cotação com atraso de 15 min: não há caminho gratuito (verificado em 13/12/2026)

- **Yahoo e Google:** têm a ação (PETR4), não a opção (PETRL459 não existe em nenhum dos dois). O Yahoo proíbe
  redistribuir os dados.
- **Site da B3** (`cotacao.b3.com.br`): tem ação e opção, mas só o último negócio, sem melhor compra e melhor venda, que
  é o que o `aovivo.js` usa no "se encerrar agora". Os termos de uso proíbem uso comercial sem autorização por escrito.
- **Caminho permitido:** licença de distribuição da B3 na modalidade Atraso | Snapshot (a mais barata; preço no item
  4.1.1 da Política Comercial de Market Data do ano), mais um distribuidor autorizado que entregue os dados. Perguntar
  ao distribuidor: preço do serviço e se o atraso inclui melhor compra e venda das opções.
- O modelo de hoje (fechamento do dia anterior) pode ser distribuído sem custo, segundo a FAQ de distribuidores da B3.

## Publicado em 31/12/2026 à noite (`ccd86d2`)

- **"Ganho maior" só aparece quando paga mais que a "Equilibrada"** em relação ao risco (`pftDisp` em `template.html`);
  senão fica "indisponível hoje" e vale a Equilibrada. Com os preços de 30/12 a trava de alta de PETR4 dava 1,19 × 1,50.
  Nos pregões de 30/10 a 30/12: 16 de 554 montagens. O montador não mudou.
- `testes/perfis_trava.js` confere todos os ativos e vencimentos do dia e usa uma cadeia fixa nos outros casos, para não
  depender do pregão. `testes/marcacao.js` espera a marcação terminar (eram 0,8 s fixos). CI inteiro verde.
- **A decidir (textos dos perfis, `DESC` em `vCartao`):** "o ganho é maior que o risco" (Ganho maior) não vale em 8 das
  538 montagens oferecidas, e "o ganho é bem menor que o risco" (Chance maior) em 3 de 432. Sugestão: comparar com a
  Equilibrada em vez de com o risco.

## Publicado em 31/12/2026 à tarde (`da50a19`)

- **"Se encerrar agora" com o preço da corretora** (`digitadoHtml` em `template.html`): na operação em aberto, um campo
  por opção; a pessoa digita e o app faz a conta do ao vivo (`resultadoAgora`) e avisa se atingiu uma regra de saída.
  Só no Pro (mostra os símbolos), nada é gravado, e some quando houver cotação ao vivo.
- **Acesso de avaliação** (status `avaliacao`) para os testadores.
- **Correção: a operação não nasce mais no prazo de saída** (15/12). A trava e a put vendida saem 7 dias antes do
  vencimento, mas o montador aceitava vencimento a partir de 7 dias: com os dados de 11/12, escolher 23/12 ou 30/12
  montava uma trava para 18/12, já na hora de sair. Agora o piso é `DIAS_SAIDA + 1`
  (`montador.js` e `montador.py`, em `montar` e `montarSinal`; a aposta simples não tem prazo de saída). Com os dados de
  11/12, 23/12 e 30/12 passam a dizer "Sem opções líquidas no prazo pedido".
- **Função `assinar` no Supabase:** a versão publicada é de 09/12 e ainda não reconhece `avaliacao` (o app já esconde o
  botão de quem tem Pro). Falta publicar a função.
- **Testar antes de publicar:** `gh workflow run testes.yml --ref lancamento` roda o CI completo sem mexer na `main`.
- **Testes no Windows:** a paridade passa os dados ao node pela linha de comando, longa demais no Windows (no CI, Linux,
  funciona); para rodar aqui, passar por arquivo numa cópia e usar `PYTHONUTF8=1`. Na `assinatura`, o `aovivo.js` falha
  porque o snapshot dela é de 19/11 (operação de 18/12 já no prazo de saída); no `lancamento` passa.

## Ainda antes de divulgar

- **Supabase no plano pago** (o grátis pausa o projeto e tem limites baixos para tráfego de anúncio). Já pausou uma vez, em 09/12.
- **Twilio:** saldo para os SMS de login (em 25/11 um código levou alguns minutos para chegar). Pendente: remetente com a marca no RCS (chamado no suporte).
- **Pixel da Meta** (se for medir anúncios): ID do pixel para instalar nas três páginas; a política de privacidade
  passa a mencioná-lo.
- **Revisão jurídica** (CVM: operação montada, ordem pronta, publicidade).
- Texto dos anúncios sem "aposta"/"bet" (a revisão da Meta classifica como jogo). Links com UTM por canal.

## Atualização noturna

O agendamento do GitHub (`atualizar.yml`, 01:47 e 12:17 UTC) falha com frequência. A tarefa agendada "VAGLIO - Atualização
diária dos preços" (claude.ai, 02:02 UTC de terça a sábado) roda na sessão de nuvem "VAGLIO - Atualização diária dos
preços (não arquivar até o tempo real)", que tem o repositório (não arquivar essa sessão); ela confere e dispara o workflow se ele não rodou. A rotina antiga, presa ao
chat de desenvolvimento, foi desligada em 25/11. Às vezes o passo
`actions/deploy-pages` falha com "No artifacts named github-pages" (problema do GitHub, o arquivo foi enviado):
esperar alguns minutos e rodar de novo só o job que falhou — desde que a execução seja do commit que está na
`main`; se ela gravou dados novos, disparar uma execução nova em vez de repetir a antiga.

## Ferramentas

`ferramentas/telas-lp/`: scripts das telas das páginas, dos números dos avisos do hero e da imagem de compartilhamento.
