import { expect, it } from 'vitest';
import { compararRenegociacoes, resumoDividas, simularDivida, simularEstrategia, taxaMensalFracao } from '../src/domain';
import { banco, divida, orcamento, registro } from './calc-fixtures';
import { saldoDevedorPorCredor } from '../src/domain/calc/dividas';

it('saldo por credor agrupa nomes, preserva a primeira grafia e ordena os saldos cadastrados', () => {
  const db = banco();
  db.dividas.push(
    divida({ id: 'a', credor: ' Banco Alfa ', saldoDevedor: 12001, dataBase: '2025-01-01', responsabilidadeEconomicaBp: 5000 }),
    divida({ id: 'b', credor: 'banco alfa', saldoDevedor: 8000, dataBase: '2026-11-01' }),
    divida({ id: 'c', credor: 'Banco Beta', saldoDevedor: 30000 }),
    divida({ id: 'd', credor: 'Quitado', saldoDevedor: 0 }),
    divida({ id: 'outro', clienteId: 'outro', credor: 'Banco Beta', saldoDevedor: 999999 }),
  );
  const antes = structuredClone(db);
  expect(saldoDevedorPorCredor(db, 'c')).toEqual({ status: 'ok', itens: [
    { credor: 'Banco Beta', saldo: 30000, dividas: 1 },
    { credor: ' Banco Alfa ', saldo: 20001, dividas: 2 },
    { credor: 'Quitado', saldo: 0, dividas: 1 },
  ], semSaldo: [] });
  expect(db).toEqual(antes);
});

it('saldo desconhecido fica fora dos itens e mantém status parcial mesmo sem saldos conhecidos', () => {
  const db = banco();
  db.dividas.push(divida({ id: 'a', credor: ' ALFA ', saldoDevedor: null }), divida({ id: 'b', credor: 'Beta', saldoDevedor: null }));
  expect(saldoDevedorPorCredor(db, 'c')).toEqual({ status: 'parcial', itens: [], semSaldo: [{ dividaId: 'a', credor: ' ALFA ' }, { dividaId: 'b', credor: 'Beta' }] });
  db.dividas.push(divida({ id: 'c', credor: 'alfa', saldoDevedor: 0 }));
  expect(saldoDevedorPorCredor(db, 'c')).toEqual({ status: 'parcial', itens: [{ credor: ' ALFA ', saldo: 0, dividas: 1 }], semSaldo: [{ dividaId: 'a', credor: ' ALFA ' }, { dividaId: 'b', credor: 'Beta' }] });
});

it('saldo por credor fica indisponível quando o cliente não tem dívidas', () => {
  const db = banco();
  expect(saldoDevedorPorCredor(db, 'c')).toEqual({ status: 'nao_disponivel', itens: [], semSaldo: [] });
  db.dividas.push(divida({ clienteId: 'outro', saldoDevedor: null }));
  expect(saldoDevedorPorCredor(db, 'c')).toEqual({ status: 'nao_disponivel', itens: [], semSaldo: [] });
});
it('encargos desconhecidos são excluídos sem virar zero e mínimo continua obrigatório', () => { const db = banco(); db.dividas.push(divida({ encargosMensais: null })); const r = simularEstrategia(db, 'c', { estrategia: 'custo', valorMensalDisponivel: 100000 }); expect(r).toMatchObject({ viavel: false, faltaParaMinimos: 100000, mesesParaQuitarTudo: null, porDivida: [] }); expect(r.excluidas[0].motivo).toContain('encargos mensais desconhecidos'); });
it('orçamento só de despesas não inventa renda zero', () => { const db = banco(); orcamento(db); db.orcamento = db.orcamento.filter(o => o.categoriaId !== 'renda'); expect(resumoDividas(db, ['c'], '2026-11').comprometimento).toMatchObject({ renda: null, status: 'nao_calculavel', fracao: null }); });
it('pagamento menor ou igual ao custo não quita; última parcela é limitada', () => { for (const pagamentoMensal of [0, 10000]) expect(simularDivida({ saldo: 1000000, taxaMensalPct: 1, pagamentoMensal }).naoQuita).toBe(true); const s = simularDivida({ saldo: 100, taxaMensalPct: 0, pagamentoMensal: 200 }); expect(s).toMatchObject({ quitaEmMeses: 1, totalPago: 100 }); expect(s.linhas[0].saldoFinal).toBe(0); expect(taxaMensalFracao({ taxaPercentual: 12, periodicidadeTaxa: 'anual' })).toBeCloseTo(0.0094887929, 10); expect(taxaMensalFracao({ taxaPercentual: null, periodicidadeTaxa: 'mensal' })).toBeNull(); });
it('renda zero, negativa ou desconhecida não permite razão de comprometimento', () => { for (const renda of [0, -100]) { const db = banco(); orcamento(db, renda); db.dividas.push(divida()); expect(resumoDividas(db, ['c'], '2026-11').comprometimento).toMatchObject({ status: 'nao_calculavel', fracao: null, parcelas: 200000 }); } const db = banco(); db.dividas.push(divida({ saldoDevedor: null, parcela: null })); expect(resumoDividas(db, ['c'], '2026-11')).toMatchObject({ total: { status: 'nao_disponivel', valor: null }, servicoMensal: { status: 'nao_disponivel' }, comprometimento: { status: 'nao_calculavel' } }); });
it('estratégia preserva mínimos e reaplica pagamentos liberados', () => { const db = banco(); db.dividas.push(divida({ id: 'a', saldoDevedor: 10000, parcela: 10000, taxaPercentual: 0 }), divida({ id: 'b', saldoDevedor: 30000, parcela: 10000, taxaPercentual: 0 })); const antes = structuredClone(db); expect(simularEstrategia(db, 'c', { estrategia: 'menor_saldo', valorMensalDisponivel: 20000 })).toMatchObject({ viavel: true, mesesParaQuitarTudo: 2, porDivida: [{ dividaId: 'a', quitaEmMeses: 1 }, { dividaId: 'b', quitaEmMeses: 2 }] }); expect(simularEstrategia(db, 'c', { estrategia: 'custo', valorMensalDisponivel: 15000 })).toMatchObject({ viavel: false, faltaParaMinimos: 5000 }); expect(db).toEqual(antes); });
it('dívida excluída por taxa ausente conserva sua parcela mínima', () => { const db = banco(); db.dividas.push(divida({ id: 'a', saldoDevedor: 10000, parcela: 10000, taxaPercentual: null }), divida({ id: 'b', saldoDevedor: 20000, parcela: 10000, taxaPercentual: 0 })); const r = simularEstrategia(db, 'c', { estrategia: 'manual', ordemManual: ['b'], valorMensalDisponivel: 20000 }); expect(r.excluidas[0].dividaId).toBe('a'); expect(r.porDivida[0].quitaEmMeses).toBe(2); expect(r.mesesParaQuitarTudo).toBeNull(); });
it('renegociação não inventa custos ou descontos', () => { const db = banco(); db.dividas.push(divida()); db.propostasRenegociacao.push({ ...registro('prop'), dividaId: 'd', clienteId: 'c', data: '2026-11-01', fonte: 'Credor', entrada: 0, valorParcela: 100000, quantidadeParcelas: 12, cetAnualPercentual: null, custosAdicionais: null, descontoInformado: null, garantiaExigida: null, status: 'recebida', observacoes: null }); expect(compararRenegociacoes(db, 'd')[0]).toMatchObject({ totalFuturo: null, descontoInformado: null, efeitoCaixaMensal: 100000 }); });
