// Programa de pontos e progresso na tela Operações: grátis vê o programa bloqueado; Premium vê os pontos do mês, a faixa,
// o prêmio do mês anterior, o nível, a sequência de meses e as conquistas (só operações reais). Também: resultado final
// gravado nas simuladas e a junção das conquistas entre aparelhos. Confere os pontos da tela contra
// supabase/functions/_compartilhado/pontos.mjs (as mesmas regras do servidor) e tira as telas para conferência visual.
// Uso: python3 build.py && python3 build_pwa.py && node testes/progresso.js
const path = require("path"), fs = require("fs"), os = require("os"), { spawn } = require("child_process");
const { chromium } = require("playwright");
const RAIZ = path.join(__dirname, "..");
let falhas = 0;
const confere = (nome, ok, extra) => { console.log((ok ? "OK    " : "FALHA ") + nome + (ok || extra === undefined ? "" : "  -> " + JSON.stringify(extra))); if (!ok) falhas++; };

(async () => {
  const P = await import(path.join(RAIZ, "supabase/functions/_compartilhado/pontos.mjs"));
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "prog-"));
  for (const f of fs.readdirSync(path.join(RAIZ, "pwa"))) if (fs.statSync(path.join(RAIZ, "pwa", f)).isFile()) fs.copyFileSync(path.join(RAIZ, "pwa", f), path.join(dir, f));
  const porta = 8770 + Math.floor(Math.random() * 9);
  const srv = spawn("python3", ["-m", "http.server", String(porta), "--bind", "127.0.0.1"], { cwd: dir, stdio: "ignore" });
  await new Promise((r) => setTimeout(r, 800));
  const b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: "block", locale: "pt-BR" });
  await ctx.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());
  const p = await ctx.newPage(), erros = []; p.on("pageerror", (e) => erros.push(e.message));
  const texto = () => p.locator("#app").innerText();
  try {
    await p.goto(`http://127.0.0.1:${porta}/`); await p.waitForSelector("#nav");
    confere("regras embutidas no app são as do servidor", await p.evaluate((f) => JSON.stringify(window.Pontos.FAIXAS) === f, JSON.stringify(P.FAIXAS)));

    // ---------- grátis: programa bloqueado, com as faixas e o convite ----------
    await p.evaluate(() => { localStorage.clear(); S.plano = "gratis"; tela = "desemp"; render(); });
    let t = await texto();
    confere("grátis: programa de pontos do Premium, com as 6 faixas e até 15 dias", /Programa de pontos/.test(t) && /Rubi/.test(t) && /Diamante/.test(t) && !/Elite/.test(t) && /até 15 por mês/.test(t) && (await p.locator("button:has-text('Conhecer o Premium')").count()) === 1, t.slice(0, 500));
    await p.screenshot({ path: path.join(os.tmpdir(), "pontos-gratis.png") });

    // ---------- Premium: pontos do mês ----------
    const cen = await p.evaluate(() => {
      S.plano = "pro"; S.conq = {}; ASSIN = { status: "ativa" };
      const hoje = hojeISO(), mes = hoje.slice(0, 7), ant = window.Pontos.mesAnterior(mes), at = Object.keys(SNAP.ativos);
      const m = (tese) => ({ tese, dias: 30, pernas: [], perdaMax: 100, estrutura: "Trava", lotes: 1 });
      const agora = Date.now(), dAnt = `${ant}-15`, idAnt = new Date(`${dAnt}T15:00:00`).getTime();
      const hs = [
        { id: agora + 1, ativo: at[0], data: hoje, m: m("alta"), real: { data: hoje, custos: 5, saida: { data: hoje, res: 50 } } },
        { id: agora + 2, ativo: at[1], data: hoje, m: m("baixa"), real: { data: hoje, custos: 5, saida: { data: hoje, res: 500 } } },
        { id: agora + 3, ativo: at[2], data: hoje, m: m("forte"), real: { data: hoje, custos: 5 } },
        { id: agora + 4, ativo: at[0], data: hoje, m: m("alta"), real: { data: hoje, custos: 5 } },
        { id: agora + 5, ativo: at[0], data: addDias(hoje, -10), m: m("alta"), real: { data: addDias(hoje, -10), custos: 5 } },   // registrada 10 dias depois: não conta
        { id: idAnt, ativo: at[0], data: dAnt, m: m("alta"), real: { data: dAnt, custos: 5, saida: { data: dAnt, res: -30 } } },   // mês anterior
        { id: agora + 7, ativo: at[0], data: hoje, m: m("alta") }];   // simulada: não conta
      localStorage.setItem("historico", JSON.stringify(hs));
      PREMIOS = [{ mes: ant, pontos: 1200, faixa: 3, dias: 4, status: "aplicado" }];
      const Pr = progresso();
      return { hs, mes, ant, doMes: Pr.doMes, xp: Pr.xp, nivel: Pr.nivel, seq: Pr.seq, ok: Pr.conq.filter((x) => x.ok).map((x) => x.id).sort() };
    });
    const validas = cen.hs.filter((o) => o.id !== cen.hs[4].id);
    const esp = P.pontosDoMes(validas, cen.mes), espAnt = P.pontosDoMes(validas, cen.ant);
    // 4 registros (400) + 2 encerramentos (100) + lucro 50 e 300 (teto) + bônus 200 = 1.050 -> Ouro, 4 dias
    confere("pontos do mês na tela = regras do servidor: 1.050, Ouro, 4 dias", cen.doMes.total === 1050 && cen.doMes.total === esp.total && cen.doMes.faixa === 3 && cen.doMes.dias === 4, { app: cen.doMes, servidor: esp });
    confere("pontos no total somam os meses (nível pelos pontos de sempre)", cen.xp === esp.total + espAnt.total && cen.nivel === 3, { xp: cen.xp, nivel: cen.nivel });
    confere("sequência: 2 meses seguidos com operação real", cen.seq === 2, cen.seq);
    confere("conquistas: primeira real, primeiro lucro, três estratégias, três ativos, faixa Ouro", cen.ok.join() === ["ativos", "ganho1", "ouro", "real1", "teses"].sort().join(), cen.ok);

    await p.evaluate(() => { tela = "desemp"; render(); });
    t = await texto();
    confere("tela: pontos do mês, faixa Ouro e quanto falta para Platina", /Pontos de \w+/.test(t) && /1\.050/.test(t) && /Ouro/.test(t) && /Faltam 950 pontos para Platina \(7 dias grátis\)/.test(t), t.slice(0, 600));
    confere("tela: prêmio do mês anterior aplicado", /faixa Ouro, 4 dias grátis \(aplicados\)/.test(t), t.slice(0, 900));
    confere("tela: nível, sequência de meses e conquistas", /Nível 3/.test(t) && /2 meses/.test(t) && /5 de 9/.test(t));
    confere("conquistas novas aparecem uma vez e ficam anotadas no perfil", /Novas conquistas:/.test(t) && (await p.evaluate(() => Object.keys(S.conq).length)) === 5);
    await p.click("summary:has-text('Faixas e regras')");
    await p.screenshot({ path: path.join(os.tmpdir(), "pontos-premium.png"), fullPage: true });
    await p.evaluate(() => { tela = "obj"; render(); tela = "desemp"; render(); });
    confere("ao voltar à tela, o aviso de conquista nova não se repete", !/Novas conquistas:|Nova conquista:/.test(await texto()));
    await p.evaluate(() => { ASSIN = { status: "parceiro" }; render(); });
    confere("Conta Parceiro: vê os pontos, avisada de que não há dias grátis", /Conta Parceiro: os pontos aparecem, sem dias grátis/.test(await texto()));
    await p.evaluate(() => { ASSIN = { status: "teste" }; render(); });
    confere("teste grátis: avisado de que os dias valem depois, com a assinatura paga", /valem depois do teste/.test(await texto()));

    // ---------- resultado final gravado na simulada ----------
    const g = await p.evaluate(() => {
      const at = Object.keys(SNAP.ativos)[0], d0 = CAL[CAL.length - 12], d1 = CAL[CAL.length - 8];
      localStorage.setItem("historico", JSON.stringify([{ id: 7, ativo: at, data: d0, m: { tese: "alta", dias: 60, pernas: [], perdaMax: 100, estrutura: "Trava", lotes: 1 } }]));
      STATUS.clear(); statusDia = S.data; STATUS.set(7, { saida: { regra: "prazo", d: d1, dSaida: CAL[CAL.length - 7], r: 12.5 }, hoje: { d: d1, r: 10 } });
      gravarEncerradas(); const o = load("historico", [])[0];
      return { fim: o.fim, aberta: abertas().some((x) => x.id === 7) };
    });
    confere("simulada que saiu pela regra: resultado gravado (o.fim) e fora das abertas", g.fim && g.fim.r === 12.5 && g.fim.como === "prazo" && !g.aberta, g);
    const g2 = await p.evaluate(() => { STATUS.clear(); return { aberta: abertas().some((x) => x.id === 7), fim: load("historico", [])[0].fim }; });
    confere("sem a marcação diária (offline), o resultado gravado continua valendo", !g2.aberta && g2.fim.r === 12.5, g2);
    const g3 = await p.evaluate(() => {
      const at = Object.keys(SNAP.ativos)[0]; localStorage.setItem("historico", JSON.stringify([{ id: 8, ativo: at, data: CAL[CAL.length - 40], m: { tese: "alta", dias: 10, pernas: [], perdaMax: 100, estrutura: "Trava", lotes: 1 } }]));
      STATUS.clear(); STATUS.set(8, { saida: null, hoje: null }); gravarEncerradas(); return load("historico", [])[0].fim || null; });
    confere("vencimento sem preços carregados não é gravado (pode ter havido regra antes)", g3 === null, g3);

    // ---------- conquistas entre aparelhos ----------
    const j = await p.evaluate(() => juntarProg({ conq: { real1: "2026-12-01", ganho1: "2026-12-08" } }, { conq: { real1: "2026-11-20", ouro: "2026-12-05" } }));
    confere("aparelhos: conquistas somadas, na data mais antiga", j.conq.real1 === "2026-11-20" && j.conq.ganho1 && j.conq.ouro, j);

    // ---------- computador ----------
    await p.setViewportSize({ width: 1440, height: 900 });
    await p.evaluate((hs) => { localStorage.setItem("historico", JSON.stringify(hs)); STATUS.clear(); ASSIN = { status: "ativa" }; tela = "desemp"; render(); }, cen.hs);
    await p.screenshot({ path: path.join(os.tmpdir(), "pontos-computador.png") });
    confere("sem erros na página", erros.length === 0, erros);
  } catch (e) { console.log("FALHA erro: " + e.message); falhas++; }
  finally { await b.close(); srv.kill(); }
  console.log(falhas ? `\n${falhas} falha(s)` : "\ntodos os casos passaram");
  process.exit(falhas ? 1 : 0);
})();
