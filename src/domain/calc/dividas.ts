import type { Cents, Divida, GscDatabase, Id, MonthKey, StatusCalculo } from '../types';
import { arredondarCentavos } from '../money';
import { indicador, soma } from './comum';
import type { Indicador } from './comum';
import { previsaoDosGrupos } from './fluxo';
export interface SaldoCredor { credor: string; saldo: Cents; dividas: number }
/** Saldo devedor cadastrado por credor, para um cliente. Mesmo critério de composicaoPatrimonio (dívidas com clienteId, saldoDevedor na data-base de cada uma).
 * Dívidas com saldoDevedor null ficam fora da soma e entram em semSaldo. Credor agrupado por nome sem diferenciar maiúsculas/espaços nas pontas (rótulo = primeira grafia encontrada). Ordem decrescente de saldo. */
export function saldoDevedorPorCredor(db: GscDatabase, clienteId: Id): { status: StatusCalculo; itens: SaldoCredor[]; semSaldo: { dividaId: Id; credor: string }[] } {
  const ds = db.dividas.filter(d => d.clienteId === clienteId);
  const grupos = new Map<string, SaldoCredor>();
  const semSaldo: { dividaId: Id; credor: string }[] = [];
  for (const d of ds) {
    const chave = d.credor.trim().toLowerCase();
    const grupo = grupos.get(chave) ?? { credor: d.credor, saldo: 0, dividas: 0 };
    grupos.set(chave, grupo);
    if (d.saldoDevedor === null) semSaldo.push({ dividaId: d.id, credor: d.credor });
    else { grupo.saldo += d.saldoDevedor; grupo.dividas++; }
  }
  return { status: !ds.length ? 'nao_disponivel' : semSaldo.length ? 'parcial' : 'ok', itens: [...grupos.values()].filter(g => g.dividas > 0).sort((a, b) => b.saldo - a.saldo), semSaldo };
}
export function taxaMensalFracao(d: Pick<Divida, 'taxaPercentual' | 'periodicidadeTaxa'>): number | null {
  if (d.taxaPercentual === null || d.periodicidadeTaxa === null) return null;
  if (!Number.isFinite(d.taxaPercentual) || d.taxaPercentual <= -100) throw new RangeError('Taxa deve ser superior a -100%.');
  return d.periodicidadeTaxa === 'anual' ? Math.expm1(Math.log1p(d.taxaPercentual / 100) / 12) : d.taxaPercentual / 100;
}
export interface LinhaSimulacaoDivida { mes: number; saldoInicial: Cents; juros: Cents; encargos: Cents; pagamento: Cents; amortizacao: Cents; saldoFinal: Cents }
export interface SimulacaoDivida { linhas: LinhaSimulacaoDivida[]; quitaEmMeses: number | null; naoQuita: boolean; motivo: string | null; totalPago: Cents; totalJuros: Cents; totalEncargos: Cents; premissas: string[] }
const premissasDivida = ['Dívida prefixada, taxa mensal constante e pagamentos no fim do mês.', 'Encargos mensais constantes; valores monetários arredondados por componente.'];
export function simularDivida(p: { saldo: Cents; taxaMensalPct: number; encargosMensais?: Cents; pagamentoMensal: Cents; mesesMax?: number }): SimulacaoDivida {
  const max = p.mesesMax ?? 1200, encargos = p.encargosMensais ?? 0;
  if (![p.saldo, p.pagamentoMensal, encargos, max].every(Number.isSafeInteger) || p.saldo < 0 || p.pagamentoMensal < 0 || encargos < 0 || max < 1 || !Number.isFinite(p.taxaMensalPct) || p.taxaMensalPct <= -100) throw new RangeError('Parâmetros de dívida inválidos.');
  const linhas: LinhaSimulacaoDivida[] = []; let saldo = p.saldo, motivo: string | null = null;
  for (let mes = 1; mes <= max && saldo > 0; mes++) {
    const juros = arredondarCentavos(saldo * p.taxaMensalPct / 100), devido = saldo + juros + encargos, pagamento = Math.min(p.pagamentoMensal, devido), amortizacao = pagamento - juros - encargos;
    const saldoFinal = devido - pagamento; linhas.push({ mes, saldoInicial: saldo, juros, encargos, pagamento, amortizacao, saldoFinal }); saldo = saldoFinal;
    if (saldo > 0 && amortizacao <= 0) { motivo = 'Pagamento não cobre juros e encargos e não reduz o saldo.'; break; }
  }
  if (saldo > 0 && !motivo) motivo = 'Não quitada no horizonte informado.';
  return { linhas, quitaEmMeses: saldo === 0 ? linhas.length : null, naoQuita: saldo > 0, motivo, totalPago: soma(linhas.map(l => l.pagamento)), totalJuros: soma(linhas.map(l => l.juros)), totalEncargos: soma(linhas.map(l => l.encargos)), premissas: [...premissasDivida] };
}
export interface ResumoDividas { total: Indicador; servicoMensal: Indicador; comprometimento: { status: StatusCalculo; fracao: number | null; renda: Cents | null; parcelas: Cents; descricao: string }; atrasadas: number }
export function resumoDividas(db: GscDatabase, ids: Id[], mes: MonthKey): ResumoDividas {
  const ds = db.dividas.filter(d => ids.includes(d.clienteId)); const total = indicador(ds.map(d => d.saldoDevedor), ds.map(d => `Saldo ${d.id}`)), servicoMensal = indicador(ds.map(d => d.parcela), ds.map(d => `Parcela ${d.id}`));
  const rendas = [...new Set(ids)].map(id => previsaoDosGrupos(db, id, mes, ['receita_fixa', 'receita_variavel']));
  const renda = rendas.length && rendas.every((r): r is number => r !== null) ? soma(rendas) : null;
  const parcelas = servicoMensal.valor ?? 0;
  return { total, servicoMensal, comprometimento: { status: renda === null || renda <= 0 ? 'nao_calculavel' : servicoMensal.status, fracao: renda !== null && renda > 0 && servicoMensal.valor !== null ? parcelas / renda : null, renda, parcelas, descricao: `Receitas fixas e variáveis previstas no orçamento de ${mes}; parcelas contratuais informadas das dívidas ${ds.map(d => d.id).join(', ') || '(nenhuma)'}. ${servicoMensal.avisos.join(' ')}` }, atrasadas: ds.filter(d => (d.diasAtraso ?? 0) > 0).length };
}
export interface SimulacaoEstrategia { estrategia: 'custo' | 'menor_saldo' | 'manual'; ordem: Id[]; viavel: boolean; faltaParaMinimos: Cents; porDivida: { dividaId: Id; quitaEmMeses: number | null; naoQuita: boolean; totalJuros: Cents }[]; mesesParaQuitarTudo: number | null; totalJuros: Cents; excluidas: { dividaId: Id; motivo: string }[]; premissas: string[] }
export function simularEstrategia(db: GscDatabase, clienteId: Id, p: { estrategia: 'custo' | 'menor_saldo' | 'manual'; ordemManual?: Id[]; valorMensalDisponivel: Cents; mesesMax?: number }): SimulacaoEstrategia {
  if (!Number.isSafeInteger(p.valorMensalDisponivel) || p.valorMensalDisponivel < 0 || !Number.isSafeInteger(p.mesesMax ?? 1200) || (p.mesesMax ?? 1200) < 1) throw new RangeError('Orçamento ou horizonte inválido.');
  const todas = db.dividas.filter(d => d.clienteId === clienteId), excluidas: SimulacaoEstrategia['excluidas'] = [];
  const elegiveis = todas.filter(d => { const faltas = [d.saldoDevedor === null ? 'saldo desconhecido' : '', taxaMensalFracao(d) === null ? 'taxa desconhecida' : '', d.parcela === null ? 'parcela desconhecida' : '', d.encargosMensais === null ? 'encargos mensais desconhecidos (informe zero quando inexistentes)' : '', d.indexada ? 'contrato indexado exige cronograma' : ''].filter(Boolean); if (faltas.length) { excluidas.push({ dividaId: d.id, motivo: faltas.join('; ') }); return false; } return true; });
  const ordemManual = [...new Set(p.ordemManual ?? [])];
  elegiveis.sort((a, b) => p.estrategia === 'custo' ? taxaMensalFracao(b)! - taxaMensalFracao(a)! || a.id.localeCompare(b.id) : p.estrategia === 'menor_saldo' ? a.saldoDevedor! - b.saldoDevedor! || a.id.localeCompare(b.id) : (ordemManual.includes(a.id) ? ordemManual.indexOf(a.id) : Infinity) - (ordemManual.includes(b.id) ? ordemManual.indexOf(b.id) : Infinity) || a.id.localeCompare(b.id));
  const minimos = soma(todas.filter(d => d.saldoDevedor !== 0).map(d => d.parcela ?? 0)), faltaParaMinimos = Math.max(0, minimos - p.valorMensalDisponivel);
  const viavel = faltaParaMinimos === 0 && !todas.some(d => d.parcela === null && d.saldoDevedor !== 0);
  const estados = elegiveis.map(d => ({ d, saldo: d.saldoDevedor!, juros: 0, quitou: d.saldoDevedor === 0 ? 0 : null as number | null }));
  // Mesmo excluídas da projeção, dívidas com parcela informada mantêm sua reserva mensal.
  const reservadoExcluidas = soma(todas.filter(d => !elegiveis.includes(d) && d.saldoDevedor !== 0).map(d => d.parcela ?? 0));
  if (viavel) for (let mes = 1; mes <= (p.mesesMax ?? 1200) && estados.some(e => e.saldo > 0); mes++) {
    const ativos = estados.filter(e => e.saldo > 0);
    const pagamentos = ativos.map(e => { const juros = arredondarCentavos(e.saldo * taxaMensalFracao(e.d)!); e.juros += juros; const devido = e.saldo + juros + (e.d.encargosMensais ?? 0); return { e, devido, pagamento: Math.min(e.d.parcela!, devido) }; });
    let sobra = p.valorMensalDisponivel - reservadoExcluidas - soma(pagamentos.map(x => x.pagamento));
    for (const x of pagamentos) { const extra = Math.min(Math.max(0, sobra), x.devido - x.pagamento); x.pagamento += extra; sobra -= extra; x.e.saldo = x.devido - x.pagamento; if (x.e.saldo === 0) x.e.quitou = mes; }
  }
  const porDivida = estados.map(e => ({ dividaId: e.d.id, quitaEmMeses: e.quitou, naoQuita: e.saldo > 0, totalJuros: e.juros }));
  return { estrategia: p.estrategia, ordem: elegiveis.map(d => d.id), viavel, faltaParaMinimos, porDivida, mesesParaQuitarTudo: viavel && !excluidas.length && porDivida.every(d => d.quitaEmMeses !== null) ? Math.max(0, ...porDivida.map(d => d.quitaEmMeses!)) : null, totalJuros: soma(porDivida.map(d => d.totalJuros)), excluidas, premissas: [...premissasDivida, 'Mínimos de todas as dívidas preservados; somente excedente vai à prioridade. Parcelas liberadas são reaplicadas na próxima dívida.', 'Encargos desconhecidos não são presumidos como zero; essas dívidas são excluídas da projeção e suas parcelas conhecidas permanecem reservadas.'] };
}
export function compararRenegociacoes(db: GscDatabase, dividaId: Id) {
  const d = db.dividas.find(d => d.id === dividaId);
  return db.propostasRenegociacao.filter(p => p.dividaId === dividaId).map(p => ({ propostaId: p.id, totalFuturo: [p.entrada, p.valorParcela, p.quantidadeParcelas, p.custosAdicionais].some(v => v === null) ? null : p.entrada! + p.valorParcela! * p.quantidadeParcelas! + p.custosAdicionais!, efeitoCaixaMensal: d?.parcela != null && p.valorParcela !== null ? d.parcela - p.valorParcela : null, descontoInformado: p.descontoInformado, avisos: ['Parcela menor não comprova menor custo total; desconto somente conforme oferta informada.', ...([['entrada', p.entrada], ['valor da parcela', p.valorParcela], ['quantidade de parcelas', p.quantidadeParcelas], ['custos adicionais', p.custosAdicionais]] as const).filter(([, v]) => v === null).map(([n]) => `${n}: não informado.`)] }));
}
