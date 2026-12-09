// Progresso (gamificação): sequência de pregões, pontos e nível, conquistas, saída no plano das reais, resultado final
// gravado nas simuladas e a junção do progresso entre aparelhos. Também tira as telas para conferência visual.
// Uso: python3 build.py && python3 build_pwa.py && node testes/progresso.js
const path = require("path"), fs = require("fs"), os = require("os"), { spawn } = require("child_process");
const { chromium } = require("playwright");
const RAIZ = path.join(__dirname, ".."), snap = require(path.join(RAIZ, "snapshot.json"));
let falhas = 0;
const confere = (nome, ok, extra) => { console.log((ok ? "OK    " : "FALHA ") + nome + (ok || extra === undefined ? "" : "  -> " + JSON.stringify(extra))); if (!ok) falhas++; };

(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "prog-"));
  for (const f of fs.readdirSync(path.join(RAIZ, "pwa"))) if (fs.statSync(path.join(RAIZ, "pwa", f)).isFile()) fs.copyFileSync(path.join(RAIZ, "pwa", f), path.join(dir, f));
  const porta = 8770 + Math.floor(Math.random() * 9);
  const srv = spawn("python3", ["-m", "http.server", String(porta), "--bind", "127.0.0.1"], { cwd: dir, stdio: "ignore" });
  await new Promise((r) => setTimeout(r, 800));
  const b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: "block", locale: "pt-BR" });
  await ctx.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());
  const p = await ctx.newPage(), erros = []; p.on("pageerror", (e) => erros.push(e.message));
  const url = `http://127.0.0.1:${porta}/`;
  try {
    await p.goto(url); await p.waitForSelector("#nav");
    // ---------- sequência de pregões ----------
    const cal = await p.evaluate(() => CAL.slice(-3));
    await p.evaluate((ant) => { localStorage.clear(); S = load("estado", {}); S.uso = { ult: ant, seq: 4, max: 4, dias: 10 }; localStorage.setItem("estado", JSON.stringify(S)); }, cal[1]);
    await p.reload(); await p.waitForSelector("#nav");
    let u = await p.evaluate(() => S.uso);
    confere("sequência: pregão seguinte ao último soma 1 (4 -> 5) e conta a visita", u.ult === snap.data && u.seq === 5 && u.max === 5 && u.dias === 11, u);
    await p.reload(); await p.waitForSelector("#nav");
    u = await p.evaluate(() => S.uso);
    confere("sequência: abrir de novo no mesmo pregão não soma", u.seq === 5 && u.dias === 11, u);
    await p.evaluate((ant) => { S.uso = { ult: ant, seq: 9, max: 12, dias: 30 }; localStorage.setItem("estado", JSON.stringify(S)); }, cal[0]);
    await p.reload(); await p.waitForSelector("#nav");
    u = await p.evaluate(() => S.uso);
    confere("sequência: pulou um pregão, recomeça em 1 e guarda o recorde", u.seq === 1 && u.max === 12 && u.dias === 31, u);

    // ---------- pontos, nível, conquistas e saída no plano ----------
    const r = await p.evaluate(() => {
      localStorage.removeItem("historico"); S.uso = { ult: SNAP.data, seq: 5, max: 5, dias: 5 }; S.conq = {}; localStorage.setItem("estado", JSON.stringify(S));
      const at = Object.keys(SNAP.ativos), m = (tese) => ({ tese, dias: 30, pernas: [], perdaMax: 100, estrutura: "Trava", lotes: 1 });
      const d0 = CAL[CAL.length - 12], d1 = CAL[CAL.length - 8], hs = [
        { id: 1, ativo: at[0], data: d0, m: m("alta"), fim: { d: d1, r: 50, como: "alvo" } },
        { id: 2, ativo: at[1], data: d0, m: m("baixa"), fim: { d: d1, r: -20, como: "limite" } },
        { id: 3, ativo: at[2], data: d0, m: m("forte"), vivo: { regra: "alvo", d: d1, r: 30 } },
        { id: 4, ativo: at[0], data: d0, m: m("alta"), real: { data: d0, custos: 5, saida: { data: CAL[CAL.length - 7], res: 40 } } },
        { id: 5, ativo: at[0], data: d0, m: m("alta"), real: { data: d0, custos: 5, saida: { data: CAL[CAL.length - 2], res: 10 } } }];
      localStorage.setItem("historico", JSON.stringify(hs));
      // regra atingida em d1 nas duas reais: a 4 encerrou 1 pregão depois (no plano), a 5 bem depois (fora)
      STATUS.set(4, { saida: { regra: "alvo", d: d1, dSaida: CAL[CAL.length - 7], r: 40 }, hoje: null });
      STATUS.set(5, { saida: { regra: "alvo", d: d1, dSaida: CAL[CAL.length - 7], r: 40 }, hoje: null });
      const P = progresso();
      return { xp: P.xp, nivel: P.nivel, nome: P.nome, plano: P.plano, ok: P.conq.filter((x) => x.ok).map((x) => x.id).sort() };
    });
    // 3 simuladas (30) + 3 encerradas (15) + 2 reais (50) + 2 encerramentos (30) + 1 no plano (20) + 5 pregões (10) = 155
    confere("pontos somam pelo histórico (155) e dão o nível 2, Aprendiz", r.xp === 155 && r.nivel === 2 && r.nome === "Aprendiz", r);
    confere("saída no plano: 1 de 2 reais com regra atingida", r.plano.ok === 1 && r.plano.de === 2, r.plano);
    confere("conquistas feitas: primeira simulação, três estratégias, três ativos, primeira real, constância", r.ok.join() === ["ativos", "real1", "seq5", "sim1", "teses"].sort().join(), r.ok);

    await p.evaluate(() => { tela = "desemp"; render(); });
    const t1 = await p.locator("#app").innerText();
    confere("tela Operações: cartão do progresso com nível, sequência e conquistas", /Seu progresso · nível 2/.test(t1) && /Aprendiz/.test(t1) && /5 pregões/.test(t1) && /5 de 9/.test(t1) && /1 de 2/.test(t1), t1.slice(0, 400));
    confere("conquistas novas aparecem uma vez e ficam anotadas no perfil", /Novas conquistas:/.test(t1) && (await p.evaluate(() => Object.keys(S.conq).length)) === 5);
    await p.click("summary:has-text('Conquistas e pontos')");
    await p.screenshot({ path: path.join(os.tmpdir(), "progresso-celular.png"), fullPage: false });
    await p.evaluate(() => { tela = "obj"; render(); tela = "desemp"; render(); });
    confere("ao voltar à tela, o aviso de conquista nova não se repete", !/Novas conquistas:|Nova conquista:/.test(await p.locator("#app").innerText()));

    // ---------- resultado final gravado na simulada ----------
    const g = await p.evaluate(() => {
      const at = Object.keys(SNAP.ativos)[0], d0 = CAL[CAL.length - 12], d1 = CAL[CAL.length - 8];
      localStorage.setItem("historico", JSON.stringify([{ id: 7, ativo: at, data: d0, m: { tese: "alta", dias: 60, pernas: [], perdaMax: 100, estrutura: "Trava", lotes: 1 } }]));
      STATUS.clear(); statusDia = S.data; STATUS.set(7, { saida: { regra: "prazo", d: d1, dSaida: CAL[CAL.length - 7], r: 12.5 }, hoje: { d: d1, r: 10 } });
      gravarEncerradas(); const o = load("historico", [])[0];
      return { fim: o.fim, aberta: abertas().some((x) => x.id === 7), linha: desempenho().enc.includes("saiu no prazo") };
    });
    confere("simulada que saiu pela regra: resultado gravado (o.fim) e fora das abertas", g.fim && g.fim.r === 12.5 && g.fim.como === "prazo" && !g.aberta, g);
    const g2 = await p.evaluate(() => { STATUS.clear(); return { aberta: abertas().some((x) => x.id === 7), fim: load("historico", [])[0].fim }; });
    confere("sem a marcação diária (offline), o resultado gravado continua valendo", !g2.aberta && g2.fim.r === 12.5, g2);
    const g3 = await p.evaluate(() => {
      const at = Object.keys(SNAP.ativos)[0]; localStorage.setItem("historico", JSON.stringify([{ id: 8, ativo: at, data: CAL[CAL.length - 40], m: { tese: "alta", dias: 10, pernas: [], perdaMax: 100, estrutura: "Trava", lotes: 1 } }]));
      STATUS.clear(); STATUS.set(8, { saida: null, hoje: null }); gravarEncerradas(); return load("historico", [])[0].fim || null; });
    confere("vencimento sem preços carregados não é gravado (pode ter havido regra antes)", g3 === null, g3);

    // ---------- junção do progresso entre aparelhos ----------
    const j = await p.evaluate(() => juntarProg({ uso: { ult: "2026-12-08", seq: 3, max: 7, dias: 20 }, conq: { sim1: "2026-12-01", real1: "2026-12-08" } },
      { uso: { ult: "2026-12-05", seq: 9, max: 9, dias: 25 }, conq: { sim1: "2026-11-20", seq5: "2026-12-05" } }));
    confere("aparelhos: sequência do pregão mais recente, recorde e dias maiores, conquistas somadas na data mais antiga",
      j.uso.ult === "2026-12-08" && j.uso.seq === 3 && j.uso.max === 9 && j.uso.dias === 25 && j.conq.sim1 === "2026-11-20" && j.conq.real1 && j.conq.seq5, j);

    // ---------- computador ----------
    await p.setViewportSize({ width: 1440, height: 900 }); await p.evaluate(() => { localStorage.setItem("historico", "[]"); STATUS.clear(); tela = "desemp"; render(); });
    await p.screenshot({ path: path.join(os.tmpdir(), "progresso-computador.png"), fullPage: false });
    confere("sem erros na página", erros.length === 0, erros);
  } catch (e) { console.log("FALHA erro: " + e.message); falhas++; }
  finally { await b.close(); srv.kill(); }
  console.log(falhas ? `\n${falhas} falha(s)` : "\ntodos os casos passaram");
  process.exit(falhas ? 1 : 0);
})();
