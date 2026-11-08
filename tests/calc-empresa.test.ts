import { expect, it } from 'vitest';
import { criarBancoVazio, criarBancoDemonstracao, exportarBackup, lerBackup, migrarBanco, analisarExclusao, excluirComDependencias } from '../src/domain';
import type { Comissao, ContratoFee } from '../src/domain';
import { contratoFeeVigente, feeContratadoNoMes, feePorCliente, receitaGscPorMes, comissoesPorProduto, resumoFinanceiroGsc } from '../src/domain/calc';
const agora = '2026-11-01T10:00:00-03:00';
const registro = { id: 'f', criadoEm: agora, atualizadoEm: agora };
const banco = () => criarBancoVazio({ agora, usuarioAtualId: 'resp_01' });
const fee = (dados: Partial<ContratoFee> = {}): ContratoFee => ({ ...registro, clienteId: 'cli_01', valorMensal: 45000, inicio: '2026-01-01', fim: null, diaVencimento: null, observacoes: null, ...dados });
const comissao = (dados: Partial<Comissao> = {}): Comissao => ({ ...registro, clienteId: null, produto: 'credito', parceiro: null, descricao: 'Comissão fictícia', valor: 10000, data: '2026-02-01', status: 'recebida', observacoes: null, ...dados });
it('vigência inclui início no último dia e fim no primeiro dia, sem rateio', () => {
 expect(contratoFeeVigente(fee({ inicio: '2026-02-28' }), '2026-02')).toBe(true);
 expect(contratoFeeVigente(fee({ fim: '2026-02-01' }), '2026-02')).toBe(true);
 expect(contratoFeeVigente(fee({ fim: '2026-01-31' }), '2026-02')).toBe(false);
 expect(contratoFeeVigente(fee({ inicio: '2026-03-01' }), '2026-02')).toBe(false);
 const db = banco(); db.contratosFee = [fee(), fee({ id: 'maior', valorMensal: 150000 }), fee({ fim: '2025-12-31' })];
 expect(feeContratadoNoMes(db, '2026-02')).toBe(195000);
 expect(feePorCliente(db, '2026-02')).toEqual([{ clienteId: 'cli_01', valorMensal: 195000, contratos: 2 }]);
});
it('soma contratos vigentes por cliente e calcula ticket pelo número de clientes', () => {
 const db = banco();
 db.contratosFee = [fee({ clienteId: 'cli_02', valorMensal: 60000 }), fee({ id: 'a', valorMensal: 45000 }), fee({ id: 'b', valorMensal: 30001 }), fee({ id: 'encerrado', fim: '2026-01-31' }), fee({ id: 'futuro', clienteId: 'cli_03', inicio: '2026-03-01' })];
 expect(feePorCliente(db, '2026-02')).toEqual([{ clienteId: 'cli_01', valorMensal: 75001, contratos: 2 }, { clienteId: 'cli_02', valorMensal: 60000, contratos: 1 }]);
 expect(resumoFinanceiroGsc(db, '2026-02')).toMatchObject({ feeMensal: 135001, contratosVigentes: 3, clientesComFee: 2, ticketMedioFee: 67501 });
});
it('receita e resumo separam previstas e canceladas, com ano civil até fim do mês', () => {
 const db = banco(); db.contratosFee = [fee()];
 db.comissoes = [comissao(), comissao({ data: '2026-02-28', valor: 20000 }), comissao({ data: '2026-01-01', valor: 5000 }), comissao({ status: 'cancelada' }), comissao({ status: 'prevista' }), comissao({ status: 'prevista', data: '2027-01-01' }), comissao({ data: '2025-12-31' }), comissao({ data: '2026-03-01' })];
 expect(receitaGscPorMes(db, ['2026-02'])).toEqual([{ mes: '2026-02', fee: 45000, comissoesRecebidas: 30000, comissoesPrevistas: 10000, total: 75000 }]);
 expect(resumoFinanceiroGsc(db, '2026-02')).toEqual({ mes: '2026-02', feeMensal: 45000, contratosVigentes: 1, clientesComFee: 1, ticketMedioFee: 45000, comissoesRecebidasMes: 30000, comissoesRecebidasAno: 35000, comissoesPrevistas: 20000, receitaMes: 75000, participacaoComissoesAnoBp: 2800 });
});
it('agrupa por produto, ordena por valor, exclui zero e respeita datas e status', () => {
 const db = banco(); db.comissoes = [comissao(), comissao({ produto: 'seguro', valor: 30000, data: '2026-02-28' }), comissao({ produto: 'cambio', valor: 0 }), comissao({ produto: 'seguro', status: 'prevista' }), comissao({ data: '2026-03-01' })];
 expect(comissoesPorProduto(db, '2026-02-01', '2026-02-28', 'recebida')).toEqual([{ produto: 'seguro', valor: 30000, quantidade: 1 }, { produto: 'credito', valor: 10000, quantidade: 1 }]);
 expect(comissoesPorProduto(db, '2026-02-01', '2026-02-28', 'prevista')).toEqual([{ produto: 'seguro', valor: 10000, quantidade: 1 }]);
 expect(feePorCliente(banco(), '2026-02')).toEqual([]);
 expect(resumoFinanceiroGsc(banco(), '2026-02')).toMatchObject({ contratosVigentes: 0, clientesComFee: 0, ticketMedioFee: null, participacaoComissoesAnoBp: null });
});
it('migra v2 sem alterar dados existentes nem o original', () => {
 const atual = criarBancoDemonstracao({ hoje: '2026-11-01', agora });
 const { contratosFee: _f, comissoes: _c, ...resto } = atual;
 const antigo = { ...resto, schemaVersion: 2 }; const copia = structuredClone(antigo);
 expect(migrarBanco(antigo, 2)).toEqual({ ...antigo, schemaVersion: 3, contratosFee: [], comissoes: [] });
 expect(antigo).toEqual(copia);
});
it('backup valida status, produto e cliente, aceitando comissão sem vínculo', () => {
 const db = criarBancoDemonstracao({ hoje: '2026-11-01', agora });
 expect(lerBackup(exportarBackup(db, agora))).toMatchObject({ ok: true, db });
 for (const campo of ['produto', 'status', 'clienteId']) {
  const envelope = JSON.parse(exportarBackup(db, agora)); envelope.dados.comissoes[0][campo] = 'inexistente';
  expect(lerBackup(JSON.stringify(envelope)).ok).toBe(false);
 }
 db.contratosFee[0]!.clienteId = 'inexistente';
 expect(lerBackup(exportarBackup(db, agora)).ok).toBe(false);
});
it('excluir cliente leva fees e comissões; exclusão individual não leva dependentes', () => {
 const db = criarBancoDemonstracao({ hoje: '2026-11-01', agora });
 const analise = analisarExclusao(db, { colecao: 'clientes', id: 'cli_01' });
 expect(analise.avisos.join()).toContain('contratos de fee'); expect(analise.avisos.join()).toContain('comissões');
 const novo = excluirComDependencias(db, { colecao: 'clientes', id: 'cli_01' }, agora);
 expect(novo.contratosFee.some(f => f.clienteId === 'cli_01')).toBe(false);
 expect(novo.comissoes.some(c => c.clienteId === 'cli_01')).toBe(false);
 expect(novo.comissoes.filter(c => c.clienteId === null)).toEqual(db.comissoes.filter(c => c.clienteId === null));
 for (const colecao of ['contratosFee', 'comissoes'] as const) expect(analisarExclusao(db, { colecao, id: db[colecao][0]!.id }).efeitos).toHaveLength(1);
});
it('seed cobre clientes atendidos, valores, histórico e quatro produtos', () => {
 const db = criarBancoDemonstracao({ hoje: '2026-11-01', agora });
 for (const cliente of db.clientes.filter(c => c.status === 'ativo' || c.status === 'implantacao')) expect(db.contratosFee.some(f => f.clienteId === cliente.id && contratoFeeVigente(f, '2026-11'))).toBe(true);
 expect(db.contratosFee.every(f => f.valorMensal >= 45000 && f.valorMensal <= 150000)).toBe(true);
 expect(db.contratosFee.some(f => f.fim !== null)).toBe(true);
 expect(new Set(db.comissoes.map(c => c.produto)).size).toBe(4);
 expect(db.comissoes.filter(c => c.status === 'cancelada')).toHaveLength(1);
 expect(db.comissoes.filter(c => c.status === 'prevista').every(c => c.data > '2026-11-01')).toBe(true);
});
