import type { Cents, ContratoFee, GscDatabase, Id, LocalDate, MonthKey, ProdutoComissao } from '../types';
import { diaNoMes, listarMeses, mesDe } from '../dates';
import { arredondarCentavos } from '../money';

export function contratoFeeVigente(c: ContratoFee, mes: MonthKey): boolean {
  return c.inicio <= diaNoMes(mes, 31) && (c.fim === null || c.fim >= diaNoMes(mes, 1));
}
export interface FeeCliente { clienteId: Id; valorMensal: Cents; contratos: number }
/** Uma linha por cliente com contrato vigente no mês (soma dos contratos), ordem decrescente de valor. */
export function feePorCliente(db: GscDatabase, mes: MonthKey): FeeCliente[] {
  const clientes = new Map<Id, FeeCliente>();
  for (const c of db.contratosFee) {
    if (!contratoFeeVigente(c, mes)) continue;
    const cliente = clientes.get(c.clienteId) ?? { clienteId: c.clienteId, valorMensal: 0, contratos: 0 };
    cliente.valorMensal += c.valorMensal;
    cliente.contratos++;
    clientes.set(c.clienteId, cliente);
  }
  return [...clientes.values()].sort((a, b) => b.valorMensal - a.valorMensal);
}
export function feeContratadoNoMes(db: GscDatabase, mes: MonthKey): Cents {
  return feePorCliente(db, mes).reduce((s, c) => s + c.valorMensal, 0);
}
export interface ReceitaMesGsc { mes: MonthKey; fee: Cents; comissoesRecebidas: Cents; comissoesPrevistas: Cents; total: Cents }
export function receitaGscPorMes(db: GscDatabase, meses: MonthKey[]): ReceitaMesGsc[] {
  return meses.map(mes => {
    const fee = feeContratadoNoMes(db, mes);
    const soma = (status: 'recebida' | 'prevista') => db.comissoes.filter(c => c.status === status && mesDe(c.data) === mes).reduce((s, c) => s + c.valor, 0);
    const comissoesRecebidas = soma('recebida');
    return { mes, fee, comissoesRecebidas, comissoesPrevistas: soma('prevista'), total: fee + comissoesRecebidas };
  });
}
export interface ComissaoPorProduto { produto: ProdutoComissao; valor: Cents; quantidade: number }
/** Somente o status informado e intervalo inclusivo; produtos com valor zero ficam fora. */
export function comissoesPorProduto(db: GscDatabase, inicio: LocalDate, fim: LocalDate, status: 'recebida' | 'prevista'): ComissaoPorProduto[] {
  const grupos = new Map<ProdutoComissao, ComissaoPorProduto>();
  for (const c of db.comissoes) {
    if (c.status !== status || c.data < inicio || c.data > fim) continue;
    const grupo = grupos.get(c.produto) ?? { produto: c.produto, valor: 0, quantidade: 0 };
    grupo.valor += c.valor; grupo.quantidade++;
    grupos.set(c.produto, grupo);
  }
  return [...grupos.values()].filter(g => g.valor !== 0).sort((a, b) => b.valor - a.valor);
}
export interface ResumoFinanceiroGsc {
  mes: MonthKey; feeMensal: Cents; contratosVigentes: number; clientesComFee: number; ticketMedioFee: Cents | null;
  comissoesRecebidasMes: Cents; comissoesRecebidasAno: Cents; comissoesPrevistas: Cents; receitaMes: Cents;
  participacaoComissoesAnoBp: number | null;
}
export function resumoFinanceiroGsc(db: GscDatabase, mes: MonthKey): ResumoFinanceiroGsc {
  const ano = receitaGscPorMes(db, listarMeses(`${mes.slice(0, 4)}-01`, mes));
  const atual = ano[ano.length - 1]!;
  const clientes = feePorCliente(db, mes);
  const clientesComFee = clientes.length;
  const contratosVigentes = clientes.reduce((s, c) => s + c.contratos, 0);
  const comissoesRecebidasAno = ano.reduce((s, m) => s + m.comissoesRecebidas, 0);
  const totalAno = ano.reduce((s, m) => s + m.total, 0);
  return { mes, feeMensal: atual.fee, contratosVigentes, clientesComFee,
    ticketMedioFee: clientesComFee === 0 ? null : arredondarCentavos(atual.fee / clientesComFee),
    comissoesRecebidasMes: atual.comissoesRecebidas, comissoesRecebidasAno,
    comissoesPrevistas: db.comissoes.filter(c => c.status === 'prevista').reduce((s, c) => s + c.valor, 0),
    receitaMes: atual.total, participacaoComissoesAnoBp: totalAno === 0 ? null : Math.round(comissoesRecebidasAno / totalAno * 10000) };
}
