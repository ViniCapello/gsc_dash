import type { CompraCartao, GscDatabase, Id, Instant, Lancamento, LocalDate, MonthKey } from '../types';
import { somarMesesChave } from '../dates';
import { noPeriodo, soma } from './comum';
import type { Periodo } from './comum';
/** Reabre a fatura e retira exclusivamente os lançamentos do seu pagamento. */
export function desfazerPagamentoFatura(db: GscDatabase, faturaId: Id, p: { agora: Instant }): { db: GscDatabase; removidos: Id[]; avisos: string[] } {
  const fatura = db.faturas.find(f => f.id === faturaId);
  if (!fatura || fatura.status === 'aberta') return { db, removidos: [], avisos: [fatura ? 'Fatura já aberta; nenhum pagamento desfeito.' : 'Fatura não encontrada.'] };
  const removidos = db.lancamentos.filter(l => l.faturaId === faturaId).map(l => l.id);
  return { db: { ...db, atualizadoEm: p.agora,
    lancamentos: db.lancamentos.filter(l => l.faturaId !== faturaId),
    faturas: db.faturas.map(f => f.id === faturaId ? { ...f, status: 'aberta', valorPago: null, pagaEm: null, atualizadoEm: p.agora } : f),
  }, removidos, avisos: [] };
}
/** Centavos restantes são distribuídos, um por parcela, nas primeiras parcelas. */
export function parcelasCompra(compra: CompraCartao): { mes: MonthKey; numero: number; valor: number }[] {
  if (!Number.isSafeInteger(compra.parcelas) || compra.parcelas < 1 || !Number.isSafeInteger(compra.valorTotal) || compra.valorTotal < 0) throw new RangeError('Compra inválida.');
  const base = Math.floor(compra.valorTotal / compra.parcelas), resto = compra.valorTotal % compra.parcelas;
  return Array.from({ length: compra.parcelas }, (_, i) => ({ mes: somarMesesChave(compra.primeiraFatura, i), numero: i + 1, valor: base + (i < resto ? 1 : 0) }));
}
export function compromissosCartao(db: GscDatabase, clienteId: Id, meses: MonthKey[]) {
  return [...new Set(meses)].flatMap(mes => db.cartoes.filter(c => c.clienteId === clienteId).map(c => {
    const itens = db.comprasCartao.filter(p => p.clienteId === clienteId && p.cartaoId === c.id).flatMap(p => parcelasCompra(p).filter(x => x.mes === mes).map(x => ({ compraId: p.id, numero: x.numero, totalParcelas: p.parcelas, valor: x.valor })));
    return { mes, cartaoId: c.id, valor: soma(itens.map(i => i.valor)), itens };
  }));
}
export function consumoCartao(db: GscDatabase, clienteId: Id, periodo: Periodo) {
  const grupos = new Map<Id, number>();
  for (const p of db.comprasCartao.filter(p => p.clienteId === clienteId && noPeriodo(p.data, periodo))) grupos.set(p.categoriaId, (grupos.get(p.categoriaId) ?? 0) + p.valorTotal);
  return [...grupos].map(([categoriaId, valor]) => ({ categoriaId, valor }));
}
export function pagarFatura(db: GscDatabase, faturaId: Id, p: { data: LocalDate; agora: Instant }): { db: GscDatabase; criados: Lancamento[]; avisos: string[] } {
  const nova = structuredClone(db), f = nova.faturas.find(f => f.id === faturaId);
  if (!f) return { db: nova, criados: [], avisos: ['Fatura não encontrada.'] };
  if (f.status === 'paga') return { db: nova, criados: [], avisos: ['Fatura já paga; nenhum lançamento criado.'] };
  // A liquidação parcial não tem detalhamento por parcela no contrato: não inferir o restante.
  if (f.status === 'paga_parcialmente' || db.lancamentos.some(l => l.faturaId === f.id)) return { db: nova, criados: [], avisos: ['Fatura com liquidações anteriores: concilie os pagamentos antes de quitar.'] };
  const grupos = new Map<Id, number>();
  for (const compra of db.comprasCartao.filter(c => c.clienteId === f.clienteId && c.cartaoId === f.cartaoId)) for (const parcela of parcelasCompra(compra).filter(x => x.mes === f.mesReferencia)) grupos.set(compra.categoriaId, (grupos.get(compra.categoriaId) ?? 0) + parcela.valor);
  const criados: Lancamento[] = [...grupos].map(([categoriaId, valor]) => {
    const base = `pagamento::${f.id}::${categoriaId}`; let id = base; let sufixo = 1;
    while (nova.lancamentos.some(l => l.id === id)) id = `${base}::${sufixo++}`;
    return { id, criadoEm: p.agora, atualizadoEm: p.agora, clienteId: f.clienteId, data: p.data, tipo: 'despesa', categoriaId, valor, descricao: `Pagamento da fatura ${f.mesReferencia}`, origem: 'cartao', naturezaDespesa: null, dividaId: null, imovelId: null, ativoId: null, posicaoId: null, metaId: null, faturaId: f.id, grupoPagamentoId: null, componentePagamento: null };
  });
  nova.lancamentos.push(...criados); f.status = 'paga'; f.pagaEm = p.data; f.valorPago = soma(criados.map(l => l.valor)); f.atualizadoEm = p.agora; nova.atualizadoEm = p.agora;
  return { db: nova, criados, avisos: [] };
}
