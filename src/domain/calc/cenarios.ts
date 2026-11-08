import type { Cenario, Cents, GscDatabase, Id, LocalDate, MonthKey } from '../types';
import { somarMesesChave } from '../dates';
import { soma } from './comum';
import { margemMensal } from './planejamento';
import { progressoMeta, saldoProjetado, taxaMensalDasPremissas } from './metas';
export interface ProjecaoCenario { cenarioId: Id | null; meses: { mes: MonthKey; renda: Cents | null; despesas: Cents | null; dividas: Cents | null; aportes: Cents; sobra: Cents | null }[]; restricao: { recursos: Cents | null; destinacoes: Cents; diferenca: Cents | null; excede: boolean }; metas: { metaId: Id; saldoFinal: Cents; atingida: boolean; mesAtingida: MonthKey | null }[]; premissas: string[]; avisos: string[] }
export function cenarioPlanoAtual(db: GscDatabase, clienteId: Id, hoje: LocalDate): Omit<Cenario, 'id' | 'criadoEm' | 'atualizadoEm'> {
  const m = margemMensal(db, clienteId, hoje.slice(0, 7)), plano = db.planosDivida.filter(p => p.clienteId === clienteId && p.dataInicio <= hoje).sort((a, b) => b.dataInicio.localeCompare(a.dataInicio))[0];
  return { clienteId, nome: 'Plano atual', horizonteMeses: 12, premissas: { modo: 'real', retornoRealAnualPct: 0 }, rendaMensal: m.rendaRecorrente, despesasMensais: m.gastosVida, pagamentoDividasMensal: plano?.valorMensalReservado ?? m.servicoDividas, aportesPorMeta: db.metas.filter(m => m.clienteId === clienteId && m.status === 'ativa' && m.categoria !== 'sair_divida').flatMap(m => m.aportePlanejadoMensal === null ? [] : [{ metaId: m.id, valorMensal: m.aportePlanejadoMensal }]), observacoes: 'Orçamento do mês de referência mantido constante; ajustes acordados não incorporados automaticamente.' };
}
export function simularCenario(db: GscDatabase, cenario: Omit<Cenario, 'id' | 'criadoEm' | 'atualizadoEm'> & { id?: Id }, hoje: LocalDate): ProjecaoCenario {
  const c = cenario;
  if (!Number.isSafeInteger(c.horizonteMeses) || c.horizonteMeses < 1 || c.aportesPorMeta.some(a => !Number.isSafeInteger(a.valorMensal) || a.valorMensal < 0)) throw new RangeError('Horizonte ou aportes inválidos.');
  const i = taxaMensalDasPremissas(c.premissas), aportes = soma(c.aportesPorMeta.map(a => a.valorMensal));
  const recursos = c.rendaMensal === null || c.despesasMensais === null ? null : c.rendaMensal - c.despesasMensais;
  const diferenca = recursos === null || c.pagamentoDividasMensal === null ? null : recursos - c.pagamentoDividasMensal - aportes;
  const avisos = [c.rendaMensal === null ? 'Renda não informada.' : '', c.despesasMensais === null ? 'Despesas não informadas.' : '', c.pagamentoDividasMensal === null ? 'Pagamento de dívidas não informado.' : '', diferenca !== null && diferenca < 0 ? 'Destinações excedem recursos: cenário exige revisão do orçamento.' : ''].filter(Boolean);
  const metas = db.metas.filter(m => m.clienteId === c.clienteId && m.status === 'ativa' && m.categoria !== 'sair_divida').map(m => {
    const V = progressoMeta(db, m.id, hoje, c.premissas).reservado, A = soma(c.aportesPorMeta.filter(a => a.metaId === m.id).map(a => a.valorMensal));
    let mesAtingida: MonthKey | null = m.valorAlvo !== null && m.valorAlvo > 0 && V >= m.valorAlvo ? hoje.slice(0, 7) : null;
    for (let n = 1; n <= c.horizonteMeses && mesAtingida === null; n++) if (m.valorAlvo !== null && m.valorAlvo > 0 && saldoProjetado(V, A, n, i) >= m.valorAlvo) mesAtingida = somarMesesChave(hoje.slice(0, 7), n - 1);
    return { metaId: m.id, saldoFinal: saldoProjetado(V, A, c.horizonteMeses, i), atingida: mesAtingida !== null, mesAtingida };
  });
  return { cenarioId: c.id ?? null, meses: Array.from({ length: c.horizonteMeses }, (_, n) => ({ mes: somarMesesChave(hoje.slice(0, 7), n), renda: c.rendaMensal, despesas: c.despesasMensais, dividas: c.pagamentoDividasMensal, aportes, sobra: diferenca })), restricao: { recursos, destinacoes: aportes + (c.pagamentoDividasMensal ?? 0), diferenca, excede: diferenca !== null && diferenca < 0 }, metas, premissas: ['Projeção em reais de hoje, aportes no fim de cada mês; renda, despesas e pagamentos constantes no horizonte.', c.premissas.modo === 'real' ? `Retorno real anual informado: ${c.premissas.retornoRealAnualPct}%.` : `Retorno nominal líquido anual ${c.premissas.retornoNominalLiquidoAnualPct}%; inflação anual ${c.premissas.inflacaoAnualPct}%; retorno real derivado pela razão dos fatores.`, 'Sem valorização automática ou redirecionamento automático de parcelas liberadas.', 'Metas projetadas conforme aportes solicitados, mesmo quando o orçamento é inviável.'], avisos };
}
