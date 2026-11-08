import type { GscDatabase, Id, LocalDate, TipoLancamento, Cents, GrupoCategoria, MonthKey } from '../types';
import { aplicarBp } from '../money';
import { noPeriodo, periodoDoMes, soma } from './comum';
import type { Periodo } from './comum';
export interface LinhaFluxo { id: Id; origem: 'lancamento' | 'imovel'; clienteId: Id; data: LocalDate; tipo: TipoLancamento; categoriaId: Id | null; valor: Cents; descricao: string; lancamentoId: Id | null; movimentoId: Id | null; imovelId: Id | null; dividaId: Id | null; ehCaucao: boolean }
/** Aluguéis derivados usam cat_outras_receitas, se cadastrada; custos usam cat_moradia. Sem categoria cadastrada, null. */
export function linhasFluxo(db: GscDatabase, clienteIds: Id[], periodo: Periodo): LinhaFluxo[] {
  const ids = new Set(clienteIds);
  const linhas: LinhaFluxo[] = db.lancamentos.filter(l => ids.has(l.clienteId) && noPeriodo(l.data, periodo)).map(l => ({ ...l, origem: 'lancamento', lancamentoId: l.id, movimentoId: null, ehCaucao: false }));
  for (const m of db.movimentosImovel.filter(m => noPeriodo(m.data, periodo))) for (const clienteId of ids) {
    const partes = db.participacoesImovel.filter(p => p.imovelId === m.imovelId && p.clienteId === clienteId);
    const explicito = m.rateio.modo === 'explicito' ? m.rateio.partes.filter(p => p.clienteId === clienteId) : null;
    if (explicito ? !explicito.length : !partes.length) continue;
    const receita = m.tipo === 'aluguel_recebido' || m.tipo === 'caucao_recebida';
    const categoria = receita ? 'cat_outras_receitas' : 'cat_moradia';
    linhas.push({ id: `${m.id}::${clienteId}`, origem: 'imovel', clienteId, data: m.data, tipo: receita ? 'receita' : 'despesa', categoriaId: db.categorias.some(c => c.id === categoria) ? categoria : null, valor: explicito ? soma(explicito.map(p => p.valor)) : aplicarBp(m.valorTotal, soma(partes.map(p => p.participacaoBp))), descricao: m.descricao ?? m.tipo, lancamentoId: null, movimentoId: m.id, imovelId: m.imovelId, dividaId: null, ehCaucao: m.tipo.startsWith('caucao_') });
  }
  return linhas.sort((a, b) => a.data.localeCompare(b.data) || a.id.localeCompare(b.id));
}
export interface ResumoFluxo { periodo: Periodo; receitas: Cents; despesas: Cents; saldoOperacional: Cents; jurosEEncargos: Cents; despesasFixas: Cents; despesasVariaveis: Cents; despesasSemNatureza: Cents; aportes: Cents; resgates: Cents; creditoRecebido: Cents; amortizacao: Cents; compraBens: Cents; vendaBens: Cents; transferencias: Cents; caucoesLiquidas: Cents; variacaoCaixa: Cents; porCategoria: { categoriaId: Id | null; tipo: 'receita' | 'despesa'; valor: Cents }[]; quantidadeLinhas: number }
/** Cauções afetam caixa pelo líquido recebido/devolvido, mas nunca o resultado operacional. */
export function resumoFluxo(db: GscDatabase, ids: Id[], periodo: Periodo): ResumoFluxo {
  const linhas = linhasFluxo(db, ids, periodo), oper = linhas.filter(l => !l.ehCaucao);
  const total = (tipo: TipoLancamento) => soma(oper.filter(l => l.tipo === tipo).map(l => l.valor));
  const receitas = total('receita'), despesas = total('despesa'), aportes = total('aporte'), resgates = total('resgate'), creditoRecebido = total('credito_recebido'), amortizacao = total('amortizacao_divida'), compraBens = total('compra_bem'), vendaBens = total('venda_bem');
  const caucoesLiquidas = soma(linhas.filter(l => l.ehCaucao).map(l => l.tipo === 'receita' ? l.valor : -l.valor));
  const porCategoria: ResumoFluxo['porCategoria'] = [];
  let despesasFixas = 0, despesasVariaveis = 0, despesasSemNatureza = 0, jurosEEncargos = 0;
  for (const l of oper) {
    if (l.tipo !== 'receita' && l.tipo !== 'despesa') continue;
    const item = porCategoria.find(c => c.categoriaId === l.categoriaId && c.tipo === l.tipo);
    if (item) item.valor += l.valor; else porCategoria.push({ categoriaId: l.categoriaId, tipo: l.tipo, valor: l.valor });
    if (l.tipo === 'despesa') {
      const original = db.lancamentos.find(x => x.id === l.lancamentoId);
      if (original?.naturezaDespesa === 'fixa') despesasFixas += l.valor; else if (original?.naturezaDespesa === 'variavel') despesasVariaveis += l.valor; else despesasSemNatureza += l.valor;
      if (original?.componentePagamento === 'juros' || original?.componentePagamento === 'encargos' || db.categorias.find(c => c.id === l.categoriaId)?.grupo === 'custo_financeiro') jurosEEncargos += l.valor;
    }
  }
  return { periodo, receitas, despesas, saldoOperacional: receitas - despesas, jurosEEncargos, despesasFixas, despesasVariaveis, despesasSemNatureza, aportes, resgates, creditoRecebido, amortizacao, compraBens, vendaBens, transferencias: total('transferencia_interna'), caucoesLiquidas, variacaoCaixa: receitas - despesas - aportes + resgates + creditoRecebido - amortizacao - compraBens + vendaBens + caucoesLiquidas, porCategoria, quantidadeLinhas: linhas.length };
}
export function fluxoMensal(db: GscDatabase, ids: Id[], meses: MonthKey[]) { return meses.map(mes => { const r = resumoFluxo(db, ids, periodoDoMes(mes)); return { mes, receitas: r.receitas, despesas: r.despesas, saldoOperacional: r.saldoOperacional, variacaoCaixa: r.variacaoCaixa }; }); }
export interface LinhaOrcamento { categoriaId: Id; grupo: GrupoCategoria; previsto: Cents | null; realizado: Cents; diferenca: Cents | null }
/** Ausência de linhas de um grupo é desconhecimento, diferente de previsão explícita zero. */
export function previsaoDosGrupos(db: GscDatabase, clienteId: Id, mes: MonthKey, grupos: GrupoCategoria[]): Cents | null {
  const itens = db.orcamento.filter(o => o.clienteId === clienteId && o.mes === mes && grupos.includes(db.categorias.find(c => c.id === o.categoriaId)?.grupo as GrupoCategoria));
  return itens.length ? soma(itens.map(o => o.previsto)) : null;
}
export function orcamentoVsRealizado(db: GscDatabase, clienteId: Id, mes: MonthKey): LinhaOrcamento[] {
  const realizado = resumoFluxo(db, [clienteId], periodoDoMes(mes));
  return db.categorias.map(c => { const itens = db.orcamento.filter(o => o.clienteId === clienteId && o.mes === mes && o.categoriaId === c.id); const previsto = itens.length ? soma(itens.map(o => o.previsto)) : null; const valor = soma(realizado.porCategoria.filter(p => p.categoriaId === c.id).map(p => p.valor)); return { categoriaId: c.id, grupo: c.grupo, previsto, realizado: valor, diferenca: previsto === null ? null : previsto - valor }; });
}
export function orcamentoPorMes(db: GscDatabase, clienteId: Id, meses: MonthKey[]) { return meses.map(mes => { const itens = db.orcamento.filter(o => o.clienteId === clienteId && o.mes === mes); const grupo = (g: GrupoCategoria) => soma(itens.filter(o => db.categorias.find(c => c.id === o.categoriaId)?.grupo === g).map(o => o.previsto)); return { mes, receitasFixas: grupo('receita_fixa'), receitasVariaveis: grupo('receita_variavel'), essenciais: grupo('essencial'), discricionarios: grupo('discricionario'), sazonais: grupo('sazonal'), custosFinanceiros: grupo('custo_financeiro'), temPrevisao: itens.length > 0 }; }); }
