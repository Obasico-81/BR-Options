// Apura o programa de pontos de um mês e aplica o prêmio (dias grátis de Premium) a cada assinante pago.
//   POST {mes?: "AAAA-MM", user_id?: uuid}   header x-premio-token = PREMIO_TOKEN (chamado pelo pg_cron no dia 3)
//   Sem mes, apura o mês anterior (fuso de São Paulo). Com user_id, só aquela conta (para conferir um caso).
// Segredos: PREMIO_TOKEN (obrigatório) e PREMIO_ASAAS = "aplicar" para mexer no Asaas. Sem PREMIO_ASAAS=aplicar, só
// grava a apuração (status "simulado"), sem adiar cobrança nem estender o Pro: o modo para conferir antes de ligar.
//
// Quem participa: assinatura com status "ativa" e assinatura no Asaas (teste grátis, Conta Parceiro, atrasada e
// cancelada ficam de fora). Contam só operações reais registradas até 5 dias depois da execução (criado_em).
// Aplicar o prêmio de N dias: as cobranças pendentes da assinatura passam N dias para a frente (o Asaas gera a próxima
// até 40 dias antes do vencimento), a assinatura também (nextDueDate), e pro_ate ganha N dias. Uma linha por conta e
// mês em premios: chamar de novo não aplica duas vezes.
import { ErroAsaas, asaas, banco, resposta } from "../_compartilhado/asaas.ts";
import { addDias, hojeSP } from "../_compartilhado/regras.ts";
import { mesAnterior, pontosDoMes } from "../_compartilhado/pontos.mjs";

const PRAZO_REGISTRO = 5;   // dias entre a execução e o registro no app

Deno.serve(async (req) => {
  const tk = Deno.env.get("PREMIO_TOKEN");
  if (req.method !== "POST" || !tk || req.headers.get("x-premio-token") !== tk) return resposta({ erro: "não autorizado" }, 401);
  let b: { mes?: string; user_id?: string } = {};
  try { b = await req.json(); } catch { /* corpo vazio: mês anterior */ }
  const mes = b.mes && /^\d{4}-\d{2}$/.test(b.mes) ? b.mes : mesAnterior(hojeSP().slice(0, 7));
  if (mes >= hojeSP().slice(0, 7)) return resposta({ erro: "o mês ainda não terminou" }, 400);
  const aplicar = Deno.env.get("PREMIO_ASAAS") === "aplicar";
  const db = banco();

  let q = db.from("assinaturas").select("user_id,status,pro_ate,asaas_assinatura").eq("status", "ativa").not("asaas_assinatura", "is", null);
  if (b.user_id) q = q.eq("user_id", b.user_id);
  const { data: contas, error } = await q;
  if (error) return resposta({ erro: error.message }, 500);

  const saida: unknown[] = [];
  for (const a of contas ?? []) {
    const { data: ja } = await db.from("premios").select("status").eq("user_id", a.user_id).eq("mes", mes).maybeSingle();
    if (ja) { saida.push({ user_id: a.user_id, ja: ja.status }); continue; }
    const { data: rows } = await db.from("operacoes").select("dados,criado_em").eq("user_id", a.user_id).eq("apagada", false);
    // deno-lint-ignore no-explicit-any
    const ops = (rows ?? []).map((r: any) => ({ ...r.dados, _criado: String(r.criado_em).slice(0, 10) }));
    // deno-lint-ignore no-explicit-any
    const P = pontosDoMes(ops, mes, (o: any) => o.real && o.real.data && o._criado <= addDias(o.real.data, PRAZO_REGISTRO));
    const status = !P.dias ? "sem_premio" : aplicar ? "aplicando" : "simulado";
    const { error: e1 } = await db.from("premios").insert({ user_id: a.user_id, mes, pontos: P.total, faixa: P.faixa, dias: P.dias, status, detalhe: P });
    if (e1) { saida.push({ user_id: a.user_id, erro: e1.message }); continue; }   // outra chamada já apurou
    if (status !== "aplicando") { saida.push({ user_id: a.user_id, pontos: P.total, faixa: P.faixa, dias: P.dias, status }); continue; }
    try {
      const sub = a.asaas_assinatura as string;
      const pend = await asaas("GET", `/subscriptions/${sub}/payments?status=PENDING`);
      const adiadas: string[] = [];
      for (const p of pend?.data ?? []) {
        await asaas("PUT", `/payments/${p.id}`, { billingType: p.billingType, value: p.value, dueDate: addDias(p.dueDate, P.dias) });
        adiadas.push(`${p.id}: ${p.dueDate} -> ${addDias(p.dueDate, P.dias)}`);
      }
      const s = await asaas("GET", `/subscriptions/${sub}`);
      if (s?.nextDueDate) await asaas("PUT", `/subscriptions/${sub}`, { nextDueDate: addDias(s.nextDueDate, P.dias) });
      const proAte = addDias(a.pro_ate && a.pro_ate > hojeSP() ? a.pro_ate : hojeSP(), P.dias);
      await db.from("assinaturas").update({ pro_ate: proAte, atualizado_em: new Date().toISOString() }).eq("user_id", a.user_id);
      await db.from("premios").update({ status: "aplicado", aplicado_em: new Date().toISOString(), detalhe: { ...P, adiadas, assinatura: `${s?.nextDueDate} -> ${s?.nextDueDate ? addDias(s.nextDueDate, P.dias) : "-"}`, pro_ate: proAte } }).eq("user_id", a.user_id).eq("mes", mes);
      saida.push({ user_id: a.user_id, pontos: P.total, faixa: P.faixa, dias: P.dias, status: "aplicado" });
    } catch (e) {
      const erro = e instanceof ErroAsaas ? JSON.stringify(e.detalhe) : String(e);
      console.error("premiar-mes", a.user_id, erro);
      await db.from("premios").update({ status: "erro", detalhe: { ...P, erro } }).eq("user_id", a.user_id).eq("mes", mes);
      saida.push({ user_id: a.user_id, status: "erro", erro });
    }
  }
  return resposta({ mes, aplicar, contas: saida.length, resultado: saida });
});
