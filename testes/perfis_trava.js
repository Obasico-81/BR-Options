// Perfis da trava (Ganho maior, Equilibrada, Chance maior): no cartão da trava de alta e de baixa, com a mesma regra
// da compra simples. Confere contra o montador (M.montar com perfil), a ordem da chance e do ganho em relação ao risco,
// o perfil guardado (S.pfTrava) valendo no Início e na Vitrine, o perfil indisponível, a volta à trava de sempre e o
// Ganho maior fora de oferta quando não paga mais que a Equilibrada.
// Uso: python3 build.py && python3 build_pwa.py && node testes/perfis_trava.js CAMINHO/pwa/index.html
const { chromium } = require("playwright");
const arq = "file://" + process.argv[2];
let falhas = 0;
const confere = (nome, ok, extra) => { console.log((ok ? "OK    " : "FALHA ") + nome + (ok || extra === undefined ? "" : "  -> " + JSON.stringify(extra))); if (!ok) falhas++; };

(async () => {
  const b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 390, height: 844 }, locale: "pt-BR" });
  await ctx.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());
  const p = await ctx.newPage(), erros = []; p.on("pageerror", (e) => erros.push(e.message));
  try {
    await p.goto(arq); await p.waitForSelector("#nav");
    // 1) com os preços do dia. Ganho maior só é oferecido quando paga mais que a Equilibrada: todos os ativos, vencimentos
    // e os dois lados, direto no montador
    const oferta = await p.evaluate(() => { localStorage.clear(); S.perda = 1e5; S.capital = 1e6; const r = { vistos: 0, erradas: [] }, ant = [S.ativo, S.venc];
      for (const at of Object.keys(SNAP.por_data[S.data])) { S.ativo = at; const a = dia();
        for (const v of vencs()) { S.venc = v.iso; for (const t of ["alta", "baixa"]) {
          const [m, e] = ["maior", undefined].map((perfil) => M.montar(t, a.S, a.chain, a.iv, S.perda, { prazoAlvo: v.d, caixa: S.capital, perfil })); if (typeof m === "string" || typeof e === "string") continue;
          const difere = m.pernas.map(([, o]) => o.s).join() !== e.pernas.map(([, o]) => o.s).join(), paga = m.ganhoMax / m.perdaMax > e.ganhoMax / e.perdaMax; r.vistos++;
          if (pftDisp(t, "maior") !== (difere && paga)) r.erradas.push([at, v.d, t]); } } }
      [S.ativo, S.venc] = ant; return r; });
    confere("Ganho maior só aparece quando paga mais que a Equilibrada (todos os ativos e vencimentos do dia)", !oferta.erradas.length, oferta);
    // perfil escolhido que não monta num ativo: vale a trava de sempre
    const volta = await p.evaluate(() => { const ant = S.ativo; let r = null; S.pfTrava = "freq"; for (const at of Object.keys(SNAP.por_data[S.data])) { S.ativo = at; for (const t of ["alta", "baixa"]) if (!r && pftDisp(t, "eq") && !pftDisp(t, "freq")) r = { at, t, cur: pftAtual(t), igual: pernasDe(montagem(t)) === pernasDe(travaMont(t, "eq")) }; } S.ativo = ant; delete S.pfTrava; return r; });
    confere("perfil indisponível no ativo: vale a trava de sempre (Equilibrada)", !volta || (volta.cur === "eq" && volta.igual), volta);

    // 2) com uma cadeia fixa (preço 100, 45 dias, volatilidade 35%, strikes a cada 2,5), para os casos abaixo rodarem em
    // qualquer pregão: há dias em que nenhum ativo tem os três perfis
    const at = await p.evaluate(() => { const at = Object.keys(SNAP.por_data[S.data])[0], a = SNAP.por_data[S.data][at], P0 = 100, v = 0.35, T = 45 / 365, r = 0.14;
      const N = (x) => { const k = 1 / (1 + 0.2316419 * Math.abs(x)), q = Math.exp(-x * x / 2) / Math.sqrt(2 * Math.PI) * k * (0.31938153 + k * (-0.356563782 + k * (1.781477937 + k * (-1.821255978 + k * 1.330274429)))); return x > 0 ? 1 - q : q; };
      a.S = P0; a.iv = v; a.chain = [];
      for (let k = 80; k <= 120; k += 2.5) { const d1 = (Math.log(P0 / k) + (r + v * v / 2) * T) / (v * Math.sqrt(T)), c = P0 * N(d1) - k * Math.exp(-r * T) * N(d1 - v * Math.sqrt(T));
        for (const [t, x] of [["C", c], ["P", c - P0 + k * Math.exp(-r * T)]]) a.chain.push({ t, k, b: Math.floor(x * 99) / 100, a: Math.ceil(x * 101) / 100, v: 9000, d: 45, s: "TESTE" + t + k * 10 }); }
      S.ativo = at; S.venc = null; save("estado", S); render(); return at; });
    const t = "alta";
    confere("cadeia fixa: os três perfis disponíveis na alta e na baixa", await p.evaluate(() => ["alta", "baixa"].every((t) => ["maior", "eq", "freq"].every((k) => pftDisp(t, k)))));
    await p.click(`[data-tese="${t}"]`);
    confere("cartão da trava: seletor com os três perfis, Equilibrada marcada", (await p.locator("[data-pft]").count()) === 3 && (await p.locator('[data-pft="eq"][aria-pressed="true"]').count()) === 1);
    const eq = await p.evaluate(() => montagem(tese));
    const eqM = await p.evaluate((t) => { const a = dia(); const m = M.montar(t, a.S, a.chain, a.iv, S.perda, { prazoAlvo: vencSel().d, caixa: S.capital }); return m; }, t);
    confere("Equilibrada: a mesma trava de sempre (montador sem perfil)", JSON.stringify(eq.pernas) === JSON.stringify(eqM.pernas));
    const R = {};
    for (const k of ["maior", "eq", "freq"]) { await p.click(`[data-pft="${k}"]`); R[k] = await p.evaluate(() => { const m = montagem(tese); return { prob: m.probImplicita, gr: m.ganhoMax / m.perdaMax, pernas: m.pernas.map(([, o]) => o.s).join("/") }; });
      R[k].tela = await p.innerText("#app"); }
    confere("chance: Ganho maior < Equilibrada < Chance maior", R.maior.prob < R.eq.prob && R.eq.prob < R.freq.prob, { maior: R.maior.prob, eq: R.eq.prob, freq: R.freq.prob });
    confere("ganho em relação ao risco: Ganho maior > Equilibrada > Chance maior", R.maior.gr > R.eq.gr && R.eq.gr > R.freq.gr, { maior: R.maior.gr, eq: R.eq.gr, freq: R.freq.gr });
    confere("cada perfil com séries diferentes", new Set([R.maior.pernas, R.eq.pernas, R.freq.pernas]).size === 3);
    confere("texto do perfil escolhido aparece", /quando perde, perde mais do que costuma ganhar/.test(R.freq.tela) && /o ganho é maior que o risco/.test(R.maior.tela));
    confere("perfil guardado: S.pfTrava = freq e o Início monta com ele", await p.evaluate((t) => S.pfTrava === "freq" && montagem(t).pernas.map(([, o]) => o.s).join("/") === pernasDe(travaMont(t, "freq")), t));
    await p.click('#nav [data-nav="vitrine"]');
    const linha = await p.evaluate(([at, t]) => { const b = document.querySelector(`[data-exp="${at}|${t}"]`); return b && b.innerText; }, [at, t]);
    confere("Vitrine: a linha da trava mostra 'Chance maior'", !!linha && /Chance maior/.test(linha), linha);
    // encarece a opção comprada do Ganho maior até ele pagar menos que a Equilibrada (o caso de PETR4 em 30/12/2026)
    for (const lado of ["alta", "baixa"]) {
      const inv = await p.evaluate((t) => { S.pfTrava = "maior"; const a = dia(), antes = pftDisp(t, "maior"), o = travaMont(t, "maior").pernas[0][1], pr = [o.a, o.b];
        for (let f = 1.02; f < 3; f += 0.02) { o.a = pr[0] * f; o.b = pr[1] * f;
          const [m, e] = ["maior", undefined].map((perfil) => M.montar(t, a.S, a.chain, a.iv, S.perda, { prazoAlvo: vencSel().d, caixa: S.capital, perfil })); if (typeof m === "string" || typeof e === "string") break;
          if (m.pernas[0][1] === o && m.ganhoMax / m.perdaMax < e.ganhoMax / e.perdaMax) { tese = t; tela = "cartao"; render(); const b = document.querySelector('[data-pft="maior"]');
            const r = { antes, disp: pftDisp(t, "maior"), atual: pftAtual(t), igual: pernasDe(montagem(t)) === pernasDe(travaMont(t, "eq")), desligado: !!b && b.disabled, texto: b && b.innerText, vantagem: vantagemHtml(t) };
            [o.a, o.b] = pr; return { ...r, depois: pftDisp(t, "maior") }; } }
        [o.a, o.b] = pr; return null; }, lado);
      confere(`trava de ${lado}, Ganho maior pagando menos: "indisponível hoje", vale a Equilibrada e a vantagem do histórico não aparece`, !!inv && inv.antes && !inv.disp && inv.atual === "eq" && inv.igual && inv.desligado && /indisponível hoje/.test(inv.texto) && inv.vantagem === "" && inv.depois, inv);
    }
    confere("sem erros na página", erros.length === 0, erros);
  } finally { await b.close(); }
  console.log(falhas ? `\n${falhas} falha(s)` : "\ntodos os casos passaram"); process.exit(falhas ? 1 : 0);
})();
