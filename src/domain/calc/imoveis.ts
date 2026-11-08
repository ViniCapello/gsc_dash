import type { AvaliacaoImovel, Bp, Cents, FinalidadeImovel, GscDatabase, Id, LocalDate, PeriodoReferencia, StatusCalculo, TipoImovel, TipoMovimentoImovel } from '../types';
import { aplicarBp, arredondarCentavos } from '../money';
import { listarMeses } from '../dates';
import { noPeriodo, soma } from './comum';
import type { Periodo } from './comum';
import { linhasFluxo } from './fluxo';
import { composicaoPatrimonio } from './patrimonio';
export function avaliacaoAtual(db: GscDatabase, imovelId: Id): AvaliacaoImovel | null { return db.avaliacoesImovel.filter(a => a.imovelId === imovelId).sort((a, b) => b.data.localeCompare(a.data) || b.atualizadoEm.localeCompare(a.atualizadoEm) || a.id.localeCompare(b.id))[0] ?? null; }
export function validarParticipacoes(db: GscDatabase, imovelId: Id): { somaBp: Bp; ok: boolean; erro: string | null } {
  const ps = db.participacoesImovel.filter(p => p.imovelId === imovelId), somaBp = soma(ps.map(p => p.participacaoBp));
  const ok = ps.every(p => Number.isInteger(p.participacaoBp) && p.participacaoBp >= 0 && p.participacaoBp <= 10000) && somaBp <= 10000;
  return { somaBp, ok, erro: ok ? null : 'Participações devem estar entre 0 e 10000 bp e somar no máximo 10000 bp.' };
}
export interface PosicaoImovel { imovelId: Id; participacaoBp: Bp; valorTotal: Cents | null; dataAvaliacao: LocalDate | null; fonte: string | null; valorAtribuivel: Cents | null; dividaVinculada: Cents; valorLiquido: Cents | null; status: StatusCalculo; avisos: string[] }
/** Imóveis subjacentes são excluídos quando a base escolhida é o valor da participação empresarial. */
export function imoveisDosClientes(db: GscDatabase, clienteIds: Id[]): PosicaoImovel[] {
  const ids = new Set(clienteIds);
  const excluidos = new Set(db.ativos.filter(a => a.tipo === 'participacao_empresarial' && a.baseConsolidacao === 'participacao' && a.titulares.some(t => ids.has(t.clienteId))).flatMap(a => a.imovelIdsSubjacentes));
  return db.imoveis.filter(i => !excluidos.has(i.id) && db.participacoesImovel.some(p => p.imovelId === i.id && ids.has(p.clienteId))).map(i => {
    const participacaoBp = soma(db.participacoesImovel.filter(p => p.imovelId === i.id && ids.has(p.clienteId)).map(p => p.participacaoBp));
    const av = avaliacaoAtual(db, i.id), ds = db.dividas.filter(d => d.imovelId === i.id && ids.has(d.clienteId));
    const valido = validarParticipacoes(db, i.id).ok, desconhecida = ds.some(d => d.saldoDevedor === null);
    const valorAtribuivel = av && valido ? aplicarBp(av.valor, participacaoBp) : null, dividaVinculada = soma(ds.map(d => d.saldoDevedor ?? 0));
    return { imovelId: i.id, participacaoBp, valorTotal: av?.valor ?? null, dataAvaliacao: av?.data ?? null, fonte: av?.fonte ?? null, valorAtribuivel, dividaVinculada, valorLiquido: valorAtribuivel === null ? null : valorAtribuivel - dividaVinculada, status: !valido ? 'nao_calculavel' : valorAtribuivel === null ? ds.some(d => d.saldoDevedor !== null) ? 'parcial' : 'nao_disponivel' : desconhecida ? 'parcial' : 'ok', avisos: [...(!av ? [`Avaliação do imóvel ${i.id} não informada.`] : []), ...ds.filter(d => d.saldoDevedor === null).map(d => `Saldo da dívida ${d.id} não informado; dívida vinculada exibe apenas o total conhecido.`), ...(!valido ? ['Participações inválidas.'] : [])] };
  });
}
export interface ResultadoLocacao { periodo: Periodo; aluguelContratado: Cents | null; aluguelRecebido: Cents; custos: Cents; custosPorTipo: { tipo: TipoMovimentoImovel; valor: Cents }[]; resultadoAntesFinanciamento: Cents; juros: Cents; encargos: Cents; amortizacao: Cents; caixaAposFinanciamento: Cents; caucoes: Cents; mesesComVacancia: number }
export function resultadoLocacao(db: GscDatabase, imovelId: Id, clienteIds: Id[] | null, periodo: Periodo): ResultadoLocacao {
  const ids = clienteIds ?? [...new Set(db.participacoesImovel.filter(p => p.imovelId === imovelId).map(p => p.clienteId))];
  const movimentos = db.movimentosImovel.filter(m => m.imovelId === imovelId && noPeriodo(m.data, periodo));
  const linhas = linhasFluxo(db, ids, periodo).filter(l => l.imovelId === imovelId && l.origem === 'imovel');
  const valor = (tipo: TipoMovimentoImovel) => clienteIds === null ? soma(movimentos.filter(m => m.tipo === tipo).map(m => m.valorTotal)) : soma(linhas.filter(l => movimentos.find(m => m.id === l.movimentoId)?.tipo === tipo).map(l => l.valor));
  const tipos = [...new Set(movimentos.map(m => m.tipo))].filter(t => t !== 'aluguel_recebido' && !t.startsWith('caucao_'));
  const custosPorTipo = tipos.map(tipo => ({ tipo, valor: valor(tipo) })), custos = soma(custosPorTipo.map(c => c.valor)), aluguelRecebido = valor('aluguel_recebido');
  const dividas = new Set(db.dividas.filter(d => d.imovelId === imovelId).map(d => d.id));
  const pagos = db.lancamentos.filter(l => (clienteIds === null || ids.includes(l.clienteId)) && noPeriodo(l.data, periodo) && (l.imovelId === imovelId || (l.dividaId !== null && dividas.has(l.dividaId))));
  const componente = (c: 'juros' | 'encargos') => soma(pagos.filter(l => l.tipo === 'despesa' && l.componentePagamento === c).map(l => l.valor));
  const juros = componente('juros'), encargos = componente('encargos'), amortizacao = soma(pagos.filter(l => l.tipo === 'amortizacao_divida').map(l => l.valor));
  const contratos = db.contratosLocacao.filter(c => c.imovelId === imovelId && c.inicio <= periodo.fim && (c.fim === null || c.fim >= periodo.inicio));
  const bp = clienteIds === null ? 10000 : soma(db.participacoesImovel.filter(p => p.imovelId === imovelId && ids.includes(p.clienteId)).map(p => p.participacaoBp));
  return { periodo, aluguelContratado: contratos.length ? aplicarBp(soma(contratos.map(c => c.aluguelContratado)), bp) : null, aluguelRecebido, custos, custosPorTipo, resultadoAntesFinanciamento: aluguelRecebido - custos, juros, encargos, amortizacao, caixaAposFinanciamento: aluguelRecebido - custos - juros - encargos - amortizacao, caucoes: valor('caucao_recebida') - valor('caucao_devolvida'), mesesComVacancia: listarMeses(periodo.inicio.slice(0, 7), periodo.fim.slice(0, 7)).filter(m => db.vacancias.some(v => v.imovelId === imovelId && v.inicio <= `${m}-31` && (v.fim === null || v.fim >= `${m}-01`) && v.inicio <= periodo.fim && (v.fim === null || v.fim >= periodo.inicio))).length };
}
export function distribuicaoImoveis(db: GscDatabase, ids: Id[]): { porTipo: { chave: TipoImovel; valor: Cents }[]; porFinalidade: { chave: FinalidadeImovel; valor: Cents }[]; porCidade: { chave: string; valor: Cents }[]; participacaoNoBruto: number | null } {
  const ps = imoveisDosClientes(db, ids), bruto = composicaoPatrimonio(db, ids).bruto;
  function agrupar<K extends string>(chave: (i: GscDatabase['imoveis'][number]) => K) { const m = new Map<K, number>(); for (const p of ps) { if (p.valorAtribuivel === null) continue; const i = db.imoveis.find(i => i.id === p.imovelId)!; const k = chave(i); m.set(k, (m.get(k) ?? 0) + p.valorAtribuivel); } return [...m].map(([chave, valor]) => ({ chave, valor })); }
  return { porTipo: agrupar(i => i.tipo), porFinalidade: agrupar(i => i.finalidade), porCidade: agrupar(i => i.cidade ?? 'Não informada'), participacaoNoBruto: bruto > 0 ? soma(ps.map(p => p.valorAtribuivel ?? 0)) / bruto : null };
}
export function rendimentoAluguel(db: GscDatabase, imovelId: Id, ids: Id[], periodo: Periodo) {
  const p = imoveisDosClientes(db, ids).find(p => p.imovelId === imovelId), r = resultadoLocacao(db, imovelId, ids, periodo), denominador = p?.valorAtribuivel ?? null;
  const status: StatusCalculo = denominador === null ? 'nao_disponivel' : denominador <= 0 ? 'nao_calculavel' : p!.status;
  return { status, fracaoNoPeriodo: denominador !== null && denominador > 0 ? r.resultadoAntesFinanciamento / denominador : null, resultado: r.resultadoAntesFinanciamento, denominador, descricao: `Período ${periodo.inicio} a ${periodo.fim}; denominador: avaliação atual atribuível (${denominador ?? 'não informada'} centavos). Deduz custos e tributos informados; antes de juros, encargos e amortização. Sem anualização.` };
}

/** Equivalência informativa; não participa dos cálculos em regime de caixa. */
export function equivalenteMensal(valor: Cents, periodo: PeriodoReferencia | null): Cents | null {
  if (periodo === 'mensal') return valor;
  if (periodo === 'anual') return arredondarCentavos(valor / 12);
  return null;
}
