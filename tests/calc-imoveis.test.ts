import { expect, it } from 'vitest';
import { avaliacaoAtual, equivalenteMensal, criarBancoDemonstracao, distribuicaoImoveis, imoveisDosClientes, periodoDoMes, rendimentoAluguel, resultadoLocacao, validarParticipacoes } from '../src/domain';
import { agora, banco, imovel, registro } from './calc-fixtures';
it('família consolida casa da praia uma única vez e seed reconcilia locação', () => { const db = criarBancoDemonstracao({ hoje: '2026-11-01', agora }); const ps = imoveisDosClientes(db, ['cli_03', 'cli_04']); expect(ps.filter(p => p.imovelId === 'imv_familia_praia')).toHaveLength(1); expect(ps.find(p => p.imovelId === 'imv_familia_praia')).toMatchObject({ participacaoBp: 10000, valorAtribuivel: 100000000, dividaVinculada: 40000000, valorLiquido: 60000000 }); expect(resultadoLocacao(db, 'imv_familia_praia', ['cli_03'], periodoDoMes('2026-11'))).toMatchObject({ resultadoAntesFinanciamento: 200000, caixaAposFinanciamento: 80000 }); expect(resultadoLocacao(db, 'imv_familia_praia', null, periodoDoMes('2026-11')).resultadoAntesFinanciamento).toBe(400000); expect(distribuicaoImoveis(db, ['cli_03']).porCidade.length).toBeGreaterThan(0); });
it('avaliação desconhecida não vira zero e denominador zero não divide', () => { const db = banco(); imovel(db, 0); expect(rendimentoAluguel(db, 'i', ['c'], periodoDoMes('2026-11'))).toMatchObject({ status: 'nao_calculavel', fracaoNoPeriodo: null }); db.avaliacoesImovel = []; expect(avaliacaoAtual(db, 'i')).toBeNull(); expect(imoveisDosClientes(db, ['c'])[0]).toMatchObject({ status: 'nao_disponivel', valorAtribuivel: null }); });
it('valida cada participação e a soma', () => { const db = banco(); imovel(db); db.participacoesImovel.push({ ...registro('p2'), imovelId: 'i', clienteId: 'x', participacaoBp: 1 }); expect(validarParticipacoes(db, 'i').ok).toBe(false); db.participacoesImovel[1].participacaoBp = -1; expect(validarParticipacoes(db, 'i').ok).toBe(false); });

it('equivalência mensal é informativa e arredonda metade para longe de zero', () => {
 expect(equivalenteMensal(100001, 'mensal')).toBe(100001);
 expect(equivalenteMensal(120000, 'anual')).toBe(10000);
 expect(equivalenteMensal(100001, 'anual')).toBe(8333);
 expect(equivalenteMensal(6, 'anual')).toBe(1);
 expect(equivalenteMensal(-6, 'anual')).toBe(-1);
 expect(equivalenteMensal(0, 'anual')).toBe(0);
 expect(equivalenteMensal(100001, 'avulso')).toBeNull();
 expect(equivalenteMensal(100001, null)).toBeNull();
});
it('período de referência não altera o resultado de caixa', () => {
 const db = criarBancoDemonstracao({ hoje: '2026-11-01', agora });
 const antes = resultadoLocacao(db, 'imv_03_apto', null, periodoDoMes('2026-11'));
 for (const movimento of db.movimentosImovel) movimento.periodoReferencia = 'anual';
 expect(resultadoLocacao(db, 'imv_03_apto', null, periodoDoMes('2026-11'))).toEqual(antes);
});
