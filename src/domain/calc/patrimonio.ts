import type { Cents, ClasseInvestimento, FotografiaPatrimonio, GscDatabase, Id, LocalDate, MonthKey, PosicaoInvestimento, StatusCalculo } from '../types';
import { aplicarBp } from '../money';
import { somarDias } from '../dates';
import { indicador, soma } from './comum';
import { imoveisDosClientes } from './imoveis';
import { resumoFluxo } from './fluxo';
export function posicoesAtuais(db: GscDatabase, clienteIds: Id[]): PosicaoInvestimento[] {
  const mapa = new Map<Id, PosicaoInvestimento>();
  for (const p of db.posicoes.filter(p => clienteIds.includes(p.clienteId))) { const anterior = mapa.get(p.posicaoId); if (!anterior || p.dataBase > anterior.dataBase || (p.dataBase === anterior.dataBase && (p.atualizadoEm > anterior.atualizadoEm || (p.atualizadoEm === anterior.atualizadoEm && p.id > anterior.id)))) mapa.set(p.posicaoId, p); }
  return [...mapa.values()];
}
export interface ComposicaoPatrimonio { status: StatusCalculo; avisos: string[]; caixa: Cents; investimentos: Cents; imoveis: Cents; outrosBens: Cents; bruto: Cents; dividas: Cents; liquido: Cents; disponivel: Cents; investimentosSemLiquidezImediata: Cents; imobilizado: Cents; itensDesconhecidos: number; dataBaseMaisAntiga: LocalDate | null; dataBaseMaisRecente: LocalDate | null; datasBaseDivergentes: boolean }
/** Disponível = caixa informado + posições explicitamente elegíveis à reserva. Não presume liquidez de outros bens. */
export function composicaoPatrimonio(db: GscDatabase, ids: Id[]): ComposicaoPatrimonio {
  const ativos = db.ativos.filter(a => a.titulares.some(t => ids.includes(t.clienteId)) && !(a.tipo === 'participacao_empresarial' && a.baseConsolidacao === 'ativos_subjacentes'));
  const ps = posicoesAtuais(db, ids), ims = imoveisDosClientes(db, ids), ds = db.dividas.filter(d => ids.includes(d.clienteId));
  let caixa = 0, outrosBens = 0; const valores: (number | null)[] = [], nomes: string[] = [], datas: string[] = [];
  for (const a of ativos) { const valor = a.valor === null ? null : aplicarBp(a.valor, soma(a.titulares.filter(t => ids.includes(t.clienteId)).map(t => t.participacaoBp))); valores.push(valor); nomes.push(`Ativo ${a.descricao}`); if (a.dataBase) datas.push(a.dataBase); if (a.tipo === 'caixa') caixa += valor ?? 0; else outrosBens += valor ?? 0; }
  for (const p of ps) { valores.push(p.valorMercado); nomes.push(`Posição ${p.posicaoId}`); datas.push(p.dataBase); }
  for (const i of ims) { valores.push(i.valorAtribuivel); nomes.push(`Avaliação do imóvel ${i.imovelId}`); if (i.dataAvaliacao) datas.push(i.dataAvaliacao); }
  for (const d of ds) { valores.push(d.saldoDevedor); nomes.push(`Saldo da dívida ${d.id}`); datas.push(d.dataBase); }
  const ind = indicador(valores, nomes), investimentos = soma(ps.map(p => p.valorMercado)), imoveis = soma(ims.map(i => i.valorAtribuivel ?? 0)), dividas = soma(ds.map(d => d.saldoDevedor ?? 0)), bruto = caixa + investimentos + imoveis + outrosBens;
  datas.sort();
  return { status: valores.length ? ind.status : 'nao_disponivel', avisos: [...ind.avisos, ...ims.filter(i => i.status === 'nao_calculavel').map(i => `Participações inválidas no imóvel ${i.imovelId}.`)], caixa, investimentos, imoveis, outrosBens, bruto, dividas, liquido: bruto - dividas, disponivel: caixa + soma(ps.filter(p => p.elegivelReserva).map(p => p.valorMercado)), investimentosSemLiquidezImediata: soma(ps.filter(p => !p.elegivelReserva).map(p => p.valorMercado)), imobilizado: imoveis + outrosBens, itensDesconhecidos: valores.filter(v => v === null).length, dataBaseMaisAntiga: datas[0] ?? null, dataBaseMaisRecente: datas.at(-1) ?? null, datasBaseDivergentes: new Set(datas).size > 1 };
}
export function distribuicaoInvestimentos(db: GscDatabase, ids: Id[]): { total: Cents; porClasse: { classe: ClasseInvestimento; valor: Cents }[]; porInstituicao: { instituicao: string; valor: Cents }[] } {
  const ps = posicoesAtuais(db, ids), classes = new Map<ClasseInvestimento, number>(), instituicoes = new Map<string, number>();
  for (const p of ps) { classes.set(p.classe, (classes.get(p.classe) ?? 0) + p.valorMercado); instituicoes.set(p.instituicao, (instituicoes.get(p.instituicao) ?? 0) + p.valorMercado); }
  return { total: soma(ps.map(p => p.valorMercado)), porClasse: [...classes].map(([classe, valor]) => ({ classe, valor })), porInstituicao: [...instituicoes].map(([instituicao, valor]) => ({ instituicao, valor })) };
}
export function vencimentosProximos(db: GscDatabase, ids: Id[], hoje: LocalDate, dias: number): PosicaoInvestimento[] { return posicoesAtuais(db, ids).filter(p => p.vencimento !== null && p.vencimento >= hoje && p.vencimento <= somarDias(hoje, dias)).sort((a, b) => a.vencimento!.localeCompare(b.vencimento!)); }
export function evolucaoPatrimonio(db: GscDatabase, clienteId: Id): { mes: MonthKey; dataBase: LocalDate; bruto: Cents | null; dividas: Cents | null; liquido: Cents | null; status: StatusCalculo }[] {
  return db.fotografias.filter(f => f.clienteId === clienteId).sort((a, b) => a.mes.localeCompare(b.mes) || a.dataBase.localeCompare(b.dataBase)).map(f => { const i = indicador([f.caixa, f.investimentos, f.imoveis, f.outrosBens], ['Caixa', 'Investimentos', 'Imóveis', 'Outros bens']); const completo = [f.caixa, f.investimentos, f.imoveis, f.outrosBens, f.dividas]; const status = indicador(completo, completo.map((_, i) => String(i))).status; return { mes: f.mes, dataBase: f.dataBase, bruto: i.valor, dividas: f.dividas, liquido: i.valor === null || f.dividas === null ? null : i.valor - f.dividas, status }; });
}
export function reconciliarEvolucao(db: GscDatabase, clienteId: Id, mesA: MonthKey, mesB: MonthKey) {
  const fotos = evolucaoPatrimonio(db, clienteId), a = fotos.find(f => f.mes === mesA), b = fotos.find(f => f.mes === mesB);
  const variacaoLiquido = a?.liquido != null && b?.liquido != null ? b.liquido - a.liquido : null;
  if (!a || !b || mesB <= mesA) return { status: 'nao_disponivel' as StatusCalculo, variacaoLiquido, poupancaNova: null, reducaoDivida: null, variacaoEstimadaPreco: null, avisos: ['Fotografias válidas dos dois meses são necessárias.'] };
  const fluxo = resumoFluxo(db, [clienteId], { inicio: somarDias(a.dataBase, 1), fim: b.dataBase });
  return { status: 'parcial' as StatusCalculo, variacaoLiquido, poupancaNova: fluxo.aportes - fluxo.resgates, reducaoDivida: a.dividas !== null && b.dividas !== null ? a.dividas - b.dividas : null, variacaoEstimadaPreco: null, avisos: ['Mudança de patrimônio não é rentabilidade. Aportes líquidos registrados são exibidos separadamente; histórico insuficiente para atribuir o restante a variação de preço ou calcular retorno.', 'Não há declaração de completude dos fluxos entre as fotografias.'] };
}
export function fotografiaDoMomento(db: GscDatabase, clienteId: Id, mes: MonthKey, hoje: LocalDate): Omit<FotografiaPatrimonio, 'id' | 'criadoEm' | 'atualizadoEm'> {
  const p = composicaoPatrimonio(db, [clienteId]);
  const desconhecido = (tipo: 'caixa' | 'outrosBens') => db.ativos.some(a => a.titulares.some(t => t.clienteId === clienteId) && a.valor === null && (tipo === 'caixa' ? a.tipo === 'caixa' : a.tipo !== 'caixa') && !(a.tipo === 'participacao_empresarial' && a.baseConsolidacao === 'ativos_subjacentes'));
  return { clienteId, mes, dataBase: hoje, caixa: desconhecido('caixa') ? null : p.caixa, investimentos: p.investimentos, imoveis: imoveisDosClientes(db, [clienteId]).some(i => i.valorAtribuivel === null) ? null : p.imoveis, outrosBens: desconhecido('outrosBens') ? null : p.outrosBens, dividas: db.dividas.some(d => d.clienteId === clienteId && d.saldoDevedor === null) ? null : p.dividas, observacao: `Fotografia dos saldos informados; datas-base ${p.dataBaseMaisAntiga ?? 'ausente'} a ${p.dataBaseMaisRecente ?? 'ausente'}. Sem valorização automática.` };
}
export function dataBaseFinanceiraMaisRecente(db: GscDatabase, clienteId: Id): LocalDate | null {
  const imoveis = new Set(db.participacoesImovel.filter(p => p.clienteId === clienteId).map(p => p.imovelId));
  const datas = [...db.lancamentos.filter(l => l.clienteId === clienteId).map(l => l.data), ...db.posicoes.filter(p => p.clienteId === clienteId).map(p => p.dataBase), ...db.ativos.filter(a => a.titulares.some(t => t.clienteId === clienteId)).flatMap(a => a.dataBase ? [a.dataBase] : []), ...db.fotografias.filter(f => f.clienteId === clienteId).map(f => f.dataBase), ...db.dividas.filter(d => d.clienteId === clienteId).map(d => d.dataBase), ...db.avaliacoesImovel.filter(a => imoveis.has(a.imovelId)).map(a => a.data)];
  return datas.sort().at(-1) ?? null;
}
