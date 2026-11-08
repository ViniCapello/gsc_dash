import { criarBancoVazio } from '../src/domain';
import type { Ativo, Divida, FotografiaPatrimonio, GscDatabase, Lancamento, Meta, PosicaoInvestimento } from '../src/domain';
export const agora = '2026-11-01T12:00:00-03:00';
export const registro = (id: string) => ({ id, criadoEm: agora, atualizadoEm: agora });
export const banco = () => criarBancoVazio({ agora, usuarioAtualId: 'r' });
export function ativo(p: Partial<Ativo> = {}): Ativo { return { ...registro('a'), tipo: 'caixa', descricao: 'Caixa', titulares: [{ clienteId: 'c', participacaoBp: 10000 }], valor: 5000000, dataBase: '2026-11-01', fonte: 'Informada', liquidez: 'Imediata', elegivelReserva: true, baseConsolidacao: null, imovelIdsSubjacentes: [], observacoes: null, ...p }; }
export function posicao(p: Partial<PosicaoInvestimento> = {}): PosicaoInvestimento { return { ...registro('p'), posicaoId: 'p', clienteId: 'c', dataBase: '2026-11-01', instituicao: 'Banco', classe: 'renda_fixa', ativo: 'CDB', valorMercado: 30000000, liquidez: null, vencimento: null, elegivelReserva: false, origem: 'manual', ...p }; }
export function divida(p: Partial<Divida> = {}): Divida { return { ...registro('d'), clienteId: 'c', credor: 'Banco', modalidade: 'emprestimo_pessoal', saldoDevedor: 20000000, principalRemanescente: null, somaParcelasFuturas: null, dataBase: '2026-11-01', taxaPercentual: 1, periodicidadeTaxa: 'mensal', cetAnualPercentual: null, parcela: 200000, diaVencimento: null, prazoRestanteMeses: null, diasAtraso: null, encargosMensais: 0, encargosDescricao: null, garantia: null, imovelId: null, obrigacaoOrigemId: null, responsabilidadeEconomicaBp: null, prioridade: null, indexada: false, observacoes: null, origem: 'manual', ...p }; }
export function lanc(p: Partial<Lancamento> = {}): Lancamento { return { ...registro('l'), clienteId: 'c', data: '2026-11-01', tipo: 'receita', categoriaId: null, valor: 2000000, descricao: '', origem: 'manual', naturezaDespesa: null, dividaId: null, imovelId: null, ativoId: null, posicaoId: null, metaId: null, faturaId: null, grupoPagamentoId: null, componentePagamento: null, ...p }; }
export function meta(p: Partial<Meta> = {}): Meta { return { ...registro('m'), clienteId: 'c', nome: 'Meta', categoria: 'reserva', valorAlvo: 2200000, prazo: '2027-11-01', prioridade: 1, aportePlanejadoMensal: 70000, dividaId: null, status: 'ativa', observacoes: null, ...p }; }
export function foto(p: Partial<FotografiaPatrimonio> = {}): FotografiaPatrimonio { return { ...registro('f'), clienteId: 'c', mes: '2026-10', dataBase: '2026-10-31', caixa: 0, investimentos: 10000000, imoveis: 0, outrosBens: 0, dividas: 0, observacao: null, ...p }; }
export function imovel(db: GscDatabase, valor = 70000000, bp = 10000) {
  db.imoveis.push({ ...registro('i'), apelido: 'Casa', tipo: 'casa', cidade: 'Santos', finalidade: 'aluguel', statusOcupacao: 'alugado', valorAquisicao: null, dataAquisicao: null, valorFiscal: null, observacoes: null });
  db.participacoesImovel.push({ ...registro('part'), imovelId: 'i', clienteId: 'c', participacaoBp: bp });
  db.avaliacoesImovel.push({ ...registro('av'), imovelId: 'i', data: '2026-11-01', valor, fonte: 'Informada' });
}
export function orcamento(db: GscDatabase, renda = 800000, gastos = 500000) {
  for (const [id, grupo, previsto] of [['renda', 'receita_fixa', renda], ['gastos', 'essencial', gastos]] as const) {
    db.categorias.push({ ...registro(id), nome: id, grupo, ativa: true });
    db.orcamento.push({ ...registro(`o_${id}`), clienteId: 'c', mes: '2026-11', categoriaId: id, previsto });
  }
}
