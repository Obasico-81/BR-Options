// Programa de pontos do Vaglio Premium (09/12/2026). Regras comuns ao app (build.py embute este arquivo como
// window.Pontos) e à função premiar-mes do Supabase, que apura o mês e aplica o prêmio. Testadas em
// testes/pontos_regras.mjs.
//
// Só operações reais contam (as que o assinante copiou e registrou como executadas na corretora). Os pontos são do mês
// e zeram todo dia 1º; a faixa atingida no mês dá dias grátis de Premium, aplicados adiando a próxima cobrança.
// Nada aqui premia o tamanho da posição: o lucro conta em relação ao risco da operação, com teto por operação.

// Faixas do mês: pontos mínimos e dias grátis de Premium.
const FAIXAS = [
  { n: 1, nome: "Bronze", min: 200, dias: 1 },
  { n: 2, nome: "Prata", min: 500, dias: 2 },
  { n: 3, nome: "Ouro", min: 1000, dias: 4 },
  { n: 4, nome: "Platina", min: 2000, dias: 7 },
  { n: 5, nome: "Diamante", min: 3500, dias: 10 },
  { n: 6, nome: "Elite", min: 5000, dias: 15 },
];
// Pontos: registrar a operação executada; registrar o encerramento (com os preços da nota); lucro, a cada 1× o risco
// ganho (proporcional, com teto por operação); bônus do mês com várias operações registradas.
const PTS = { registro: 100, encerramento: 50, lucroPorRisco: 100, lucroMax: 300, bonusOps: 4, bonus: 200 };

const mesDe = (iso) => String(iso || "").slice(0, 7);
const mesAnterior = (mes) => {
  const [a, m] = mes.split("-").map(Number);
  return m === 1 ? `${a - 1}-12` : `${a}-${String(m - 1).padStart(2, "0")}`;
};
function faixaDe(pontos) {
  let f = null;
  for (const x of FAIXAS) if (pontos >= x.min) f = x;
  return f;
}
const proximaFaixa = (pontos) => FAIXAS.find((x) => pontos < x.min) || null;

// Pontos de uma operação real no mês: o registro conta no mês da execução; o encerramento e o lucro, no mês do
// encerramento registrado. Encerramento antes da execução não conta.
function pontosDaOperacao(o, mes) {
  const p = { registro: 0, encerramento: 0, lucro: 0 };
  if (!o || !o.real || !o.m) return p;
  if (mesDe(o.real.data) === mes) p.registro = PTS.registro;
  const s = o.real.saida;
  if (s && mesDe(s.data) === mes && s.data >= o.real.data) {
    p.encerramento = PTS.encerramento;
    const risco = Number(o.m.perdaMax) || 0, res = Number(s.res) || 0;
    if (res > 0 && risco > 0) p.lucro = Math.min(PTS.lucroMax, Math.round((PTS.lucroPorRisco * res) / risco));
  }
  return p;
}

// Pontos do mês ("AAAA-MM") com as operações do histórico. valida(o): filtro extra (o servidor só aceita operação
// registrada até alguns dias depois da execução).
function pontosDoMes(ops, mes, valida) {
  const r = { mes, registro: 0, encerramento: 0, lucro: 0, bonus: 0, ops: 0 };
  for (const o of ops || []) {
    if (!o || !o.real || (valida && !valida(o))) continue;
    const p = pontosDaOperacao(o, mes);
    r.registro += p.registro; r.encerramento += p.encerramento; r.lucro += p.lucro;
    if (p.registro) r.ops++;
  }
  if (r.ops >= PTS.bonusOps) r.bonus = PTS.bonus;
  r.total = r.registro + r.encerramento + r.lucro + r.bonus;
  const f = faixaDe(r.total);
  r.faixa = f ? f.n : 0; r.dias = f ? f.dias : 0;
  return r;
}

// Meses em que alguma operação real pontua (execução ou encerramento), em ordem.
function mesesComPontos(ops) {
  const s = new Set();
  for (const o of ops || []) if (o && o.real) { s.add(mesDe(o.real.data)); if (o.real.saida) s.add(mesDe(o.real.saida.data)); }
  return [...s].filter(Boolean).sort();
}

export { FAIXAS, PTS, mesDe, mesAnterior, faixaDe, proximaFaixa, pontosDaOperacao, pontosDoMes, mesesComPontos };
