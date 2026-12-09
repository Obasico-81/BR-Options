// Programa de pontos (supabase/functions/_compartilhado/pontos.mjs): pontos por operação real no mês, teto do lucro,
// bônus, faixas e dias grátis. Uso: node testes/pontos_regras.mjs
import * as P from "../supabase/functions/_compartilhado/pontos.mjs";
let falhas = 0;
const confere = (nome, ok, extra) => { console.log((ok ? "OK    " : "FALHA ") + nome + (ok || extra === undefined ? "" : "  -> " + JSON.stringify(extra))); if (!ok) falhas++; };
const op = (data, risco, saida, res) => ({ m: { perdaMax: risco }, real: { data, custos: 5, ...(saida ? { saida: { data: saida, res } } : {}) } });

confere("faixas em ordem, 6 faixas, de 200 a 5.000 pontos e de 1 a 15 dias", P.FAIXAS.length === 6 && P.FAIXAS.every((f, i) => !i || (f.min > P.FAIXAS[i - 1].min && f.dias > P.FAIXAS[i - 1].dias)) && P.FAIXAS[0].min === 200 && P.FAIXAS[5].dias === 15);
confere("faixa: 199 nenhuma, 200 Bronze, 4.999 Rubi, 5.000 Diamante (a mais alta)", P.faixaDe(199) === null && P.faixaDe(200).nome === "Bronze" && P.faixaDe(4999).nome === "Rubi" && P.faixaDe(9999).nome === "Diamante" && P.FAIXAS.map((f) => f.nome).join() === "Bronze,Prata,Ouro,Platina,Rubi,Diamante");
confere("próxima faixa: de 600 é Ouro; de 5.000, nenhuma", P.proximaFaixa(600).nome === "Ouro" && P.proximaFaixa(5000) === null);
confere("mês anterior: janeiro volta para dezembro do ano anterior", P.mesAnterior("2027-01") === "2026-12" && P.mesAnterior("2026-12") === "2026-11");

let r = P.pontosDoMes([op("2026-12-02", 400, "2026-12-10", 200)], "2026-12");
confere("registro 100 + encerramento 50 + lucro de 0,5× o risco = 50 -> 200, Bronze, 1 dia", r.total === 200 && r.lucro === 50 && r.faixa === 1 && r.dias === 1, r);
r = P.pontosDoMes([op("2026-12-02", 100, "2026-12-10", 1000)], "2026-12");
confere("lucro de 10× o risco fica no teto de 300 por operação", r.lucro === 300 && r.total === 450, r);
r = P.pontosDoMes([op("2026-12-02", 100, "2026-12-10", -80)], "2026-12");
confere("encerramento com perda: conta o registro e o encerramento, lucro zero", r.total === 150 && r.lucro === 0, r);
r = P.pontosDoMes([op("2026-11-28", 100, "2026-12-03", 100)], "2026-12");
confere("executada em novembro e encerrada em dezembro: dezembro só tem o encerramento e o lucro", r.registro === 0 && r.encerramento === 50 && r.lucro === 100, r);
confere("... e novembro tem o registro", P.pontosDoMes([op("2026-11-28", 100, "2026-12-03", 100)], "2026-11").total === 100);
r = P.pontosDoMes([op("2026-12-10", 100, "2026-12-05", 100)], "2026-12");
confere("encerramento antes da execução não pontua", r.encerramento === 0 && r.lucro === 0, r);
r = P.pontosDoMes([1, 2, 3, 4].map((d) => op(`2026-12-0${d}`, 100)), "2026-12");
confere("4 operações registradas no mês: 400 + bônus de 200 = 600, Prata", r.ops === 4 && r.bonus === 200 && r.total === 600 && r.faixa === 2, r);
r = P.pontosDoMes([{ m: { perdaMax: 100 }, data: "2026-12-02" }], "2026-12");
confere("operação simulada não pontua", r.total === 0 && r.faixa === 0, r);
r = P.pontosDoMes([op("2026-12-02", 100), op("2026-12-03", 100)], "2026-12", (o) => o.real.data !== "2026-12-03");
confere("o filtro do servidor tira operações (ex.: registradas muito depois da execução)", r.total === 100, r);
confere("meses com pontos: execução e encerramento", P.mesesComPontos([op("2026-11-28", 100, "2026-12-03", 1), op("2026-10-01", 100)]).join() === "2026-10,2026-11,2026-12");

console.log(falhas ? `\n${falhas} falha(s)` : "\nTudo certo.");
process.exit(falhas ? 1 : 0);
