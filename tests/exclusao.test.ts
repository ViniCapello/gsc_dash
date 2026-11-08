import { describe, expect, it } from 'vitest';
import { analisarExclusao, excluirComDependencias, criarBancoDemonstracao, NOMES_COLECOES, validarIntegridade, pagarFatura, desfazerPagamentoFatura } from '../src/domain';
import type { AlvoExclusao, GscDatabase } from '../src/domain';

const agora = '2026-11-01T10:00:00-03:00';
const depois = '2026-11-02T10:00:00-03:00';
const banco = () => criarBancoDemonstracao({ hoje: '2026-11-01', agora });

function conferir(db: GscDatabase, alvo: AlvoExclusao) {
  const antes = structuredClone(db);
  const a = analisarExclusao(db, alvo);
  const resultado = excluirComDependencias(db, alvo, depois);
  expect(db).toEqual(antes);
  expect(validarIntegridade(resultado), `${alvo.colecao}/${alvo.id}`).toEqual([]);
  if (!a.permitido) { expect(resultado).toBe(db); return resultado; }
  expect(a.efeitos[0].colecao).toBe(alvo.colecao);
  expect(a.efeitos[0].removidos[0]).toBe(alvo.id);
  expect({ ...resultado, ...Object.fromEntries(NOMES_COLECOES.map(c => [c, db[c]])) }).toEqual(db);
  for (const c of NOMES_COLECOES) {
    const e = a.efeitos.find(e => e.colecao === c);
    expect(new Set(e?.removidos).size).toBe(e?.removidos.length ?? 0);
    expect(new Set(e?.desvinculados).size).toBe(e?.desvinculados.length ?? 0);
    expect(resultado[c].map(r => r.id)).toEqual(db[c].filter(r => !e?.removidos.includes(r.id)).map(r => r.id));
    for (const r of db[c]) {
      const novo = resultado[c].find(n => n.id === r.id);
      if (e?.removidos.includes(r.id)) expect(novo).toBeUndefined();
      else if (e?.desvinculados.includes(r.id)) { expect(novo).toBeDefined(); expect(novo).not.toEqual(r); expect(novo!.atualizadoEm).toBe(depois); }
      else expect(novo).toEqual(r);
    }
  }
  return resultado;
}

describe('exclusão com dependências', () => {
  for (const hoje of ['2026-11-01', '2027-03-15']) it(`preserva integridade e efeitos para TODOS os registros e coleções em ${hoje}`, () => {
    const db = criarBancoDemonstracao({ hoje, agora });
    expect(validarIntegridade(db)).toEqual([]);
    for (const colecao of NOMES_COLECOES) for (const r of db[colecao]) conferir(db, { colecao, id: r.id });
  }, 120_000);
  it('alvo inexistente devolve o mesmo banco', () => {
    const db = banco();
    for (const colecao of NOMES_COLECOES) {
      const alvo = { colecao, id: 'inexistente' };
      expect(analisarExclusao(db, alvo)).toMatchObject({ encontrado: false, permitido: false, efeitos: [] });
      expect(excluirComDependencias(db, alvo, depois)).toBe(db);
    }
  });
  it('grupo de pagamento da dívida remove principal, juros e encargos sem recalcular saldo', () => {
    const db = banco(), base = db.lancamentos[0];
    db.lancamentos.push(...(['principal', 'juros', 'encargos'] as const).map((componentePagamento, i) => ({ ...base, id: `grupo_${i}`, grupoPagamentoId: 'pagamento_ficticio', componentePagamento, faturaId: null, dividaId: db.dividas[0].id })));
    const alvo = { colecao: 'lancamentos' as const, id: 'grupo_1' };
    expect(analisarExclusao(db, alvo).efeitos[0].removidos).toEqual(['grupo_1', 'grupo_0', 'grupo_2']);
    expect(analisarExclusao(db, alvo).avisos.join()).toContain('não é recalculado');
    expect(conferir(db, alvo).dividas).toEqual(db.dividas);
  });
  it('lançamento de fatura bloqueado com mês e orientação', () => {
    const db = banco(), f = db.faturas[0];
    db.lancamentos.push({ ...db.lancamentos[0], id: 'pag_ficticio', faturaId: f.id });
    const alvo = { colecao: 'lancamentos' as const, id: 'pag_ficticio' };
    expect(analisarExclusao(db, alvo).bloqueios.join()).toContain(`${f.mesReferencia.slice(5)}/${f.mesReferencia.slice(0, 4)}`);
    expect(conferir(db, alvo)).toBe(db);
  });
  it('categoria em uso bloqueia e sugere desativar', () => {
    const db = banco(), id = db.comprasCartao[0].categoriaId;
    expect(analisarExclusao(db, { colecao: 'categorias', id }).bloqueios.join()).toContain('desative');
    expect(conferir(db, { colecao: 'categorias', id })).toBe(db);
  });
  it('compra em fatura paga bloqueia; aberta vazia é removida', () => {
    const db = banco(), compra = db.comprasCartao[0], f = db.faturas.find(f => f.cartaoId === compra.cartaoId)!;
    f.mesReferencia = compra.primeiraFatura; f.status = 'paga';
    expect(conferir(db, { colecao: 'comprasCartao', id: compra.id })).toBe(db);
    f.status = 'aberta'; db.comprasCartao = [compra];
    db.faturas = [f]; db.lancamentos = db.lancamentos.filter(l => l.faturaId === null);
    const novo = conferir(db, { colecao: 'comprasCartao', id: compra.id });
    expect(novo.faturas.some(r => r.id === f.id)).toBe(false);
  });
  it('última participação bloqueia e orienta excluir imóvel', () => {
    const db = banco(), p = db.participacoesImovel.find(p => db.participacoesImovel.filter(o => o.imovelId === p.imovelId).length === 1)!;
    expect(analisarExclusao(db, { colecao: 'participacoesImovel', id: p.id }).bloqueios.join()).toContain('exclua o imóvel');
    expect(conferir(db, { colecao: 'participacoesImovel', id: p.id })).toBe(db);
  });
  it('ocorrência de série bloqueada', () => {
    const db = banco(), e = db.eventos.find(e => e.serieId)!;
    expect(conferir(db, { colecao: 'eventos', id: e.id })).toBe(db);
  });
  it('série com ocorrência realizada preserva evento avulso e remove agendadas/canceladas', () => {
    const db = banco(), s = db.series[0], e = db.eventos.find(e => e.serieId === s.id)!;
    e.status = 'realizada';
    db.eventos.push({ ...e, id: 'nao_realizada_ficticia', status: 'nao_realizada' }, { ...e, id: 'cancelada_ficticia', status: 'cancelada' });
    const novo = conferir(db, { colecao: 'series', id: s.id });
    for (const id of [e.id, 'nao_realizada_ficticia']) expect(novo.eventos.find(e => e.id === id)).toMatchObject({ serieId: null, ocorrenciaChave: null, excecaoSerie: false });
    expect(novo.eventos.some(e => e.id === 'cancelada_ficticia')).toBe(false);
  });
  it('posição com e sem todoHistorico e última data-base', () => {
    const db = banco(), p = db.posicoes[0];
    db.posicoes = db.posicoes.filter(o => o.posicaoId !== p.posicaoId || o.id === p.id);
    db.posicoes.push({ ...p, id: 'outra_data', dataBase: '2020-01-01' });
    db.lancamentos[0].posicaoId = p.posicaoId;
    const novo = conferir(db, { colecao: 'posicoes', id: p.id });
    expect(novo.lancamentos[0].posicaoId).toBe(p.posicaoId);
    const total = conferir(db, { colecao: 'posicoes', id: p.id, todoHistorico: true });
    expect(total.posicoes.some(o => o.posicaoId === p.posicaoId)).toBe(false);
    expect(total.lancamentos[0].posicaoId).toBeNull();
    const ultimo = conferir(novo, { colecao: 'posicoes', id: 'outra_data' });
    expect(ultimo.lancamentos[0].posicaoId).toBeNull();
  });
  it('imóvel com dois donos remove suas dependências para todos', () => {
    const db = banco(), id = 'imv_familia_praia';
    expect(db.participacoesImovel.filter(p => p.imovelId === id)).toHaveLength(2);
    const novo = conferir(db, { colecao: 'imoveis', id });
    expect(novo.participacoesImovel.some(p => p.imovelId === id)).toBe(false);
    expect(analisarExclusao(db, { colecao: 'imoveis', id }).avisos.join()).toContain('todos');
  });
  it('exclusão de cliente com imóvel compartilhado mantém imóvel e participações do outro dono', () => {
    const db = banco(), id = 'imv_familia_praia';
    const participacao = db.participacoesImovel.find(p => p.imovelId === id && p.clienteId === 'cli_04')!;
    const novo = conferir(db, { colecao: 'clientes', id: 'cli_03' });
    expect(novo.imoveis.find(r => r.id === id)).toEqual(db.imoveis.find(r => r.id === id));
    expect(novo.participacoesImovel.find(r => r.id === participacao.id)).toEqual(participacao);
    expect(analisarExclusao(db, { colecao: 'clientes', id: 'cli_03' }).avisos[0]).toBe('Prefira arquivar: o cadastro sai da lista ativa e todo o histórico é preservado. Excluir apaga o cadastro e os registros listados.');
  });
  it('responsável referenciado somente em histórico também bloqueia', () => {
    const db = banco();
    db.responsaveis.push({ ...db.responsaveis[0], id: 'autor_antigo' });
    db.clientes[0].historicoStatus[0].autorId = 'autor_antigo';
    expect(conferir(db, { colecao: 'responsaveis', id: 'autor_antigo' })).toBe(db);
  });
  it('participação compartilhada retira somente sua parte do rateio explícito', () => {
    const db = banco(), p = db.participacoesImovel.find(p => p.imovelId === 'imv_familia_praia')!;
    const outro = db.participacoesImovel.find(o => o.imovelId === p.imovelId && o.id !== p.id)!;
    const movimento = { ...db.movimentosImovel[0], id: 'rateio_ficticio', imovelId: p.imovelId,
      rateio: { modo: 'explicito' as const, partes: [{ clienteId: p.clienteId, valor: 100 }, { clienteId: outro.clienteId, valor: 200 }] } };
    db.movimentosImovel.push(movimento);
    const novo = conferir(db, { colecao: 'participacoesImovel', id: p.id });
    expect(novo.movimentosImovel.find(r => r.id === movimento.id)?.rateio).toEqual({ modo: 'explicito', partes: [{ clienteId: outro.clienteId, valor: 200 }] });
    expect(novo.participacoesImovel.find(r => r.id === outro.id)).toEqual(outro);
  });
  it('cartão preserva os pagamentos no caixa e remove compras e faturas', () => {
    const db = banco(), cartao = db.cartoes[0];
    const faturas = db.faturas.filter(f => f.cartaoId === cartao.id).map(f => f.id);
    const pagamentos = db.lancamentos.filter(l => l.faturaId && faturas.includes(l.faturaId));
    expect(pagamentos.length).toBeGreaterThan(0);
    const novo = conferir(db, { colecao: 'cartoes', id: cartao.id });
    expect(novo.comprasCartao.some(c => c.cartaoId === cartao.id)).toBe(false);
    expect(novo.faturas.some(f => f.cartaoId === cartao.id)).toBe(false);
    for (const l of pagamentos) expect(novo.lancamentos.find(r => r.id === l.id)).toEqual({ ...l, faturaId: null, atualizadoEm: depois });
  });
  it('dívida limpa origem de outras dívidas, plano, meta e referências do CRM', () => {
    const db = banco(), d = db.dividas[0];
    db.dividas[1].obrigacaoOrigemId = d.id;
    db.planosDivida[0].ordemManual = [d.id, db.dividas[1].id];
    db.metas[0].dividaId = d.id; db.metas[0].categoria = 'sair_divida';
    db.interacoes[0].vinculo = { tipo: 'divida', id: d.id };
    db.tarefas[0].vinculo = { tipo: 'divida', id: d.id };
    const novo = conferir(db, { colecao: 'dividas', id: d.id });
    expect(novo.dividas.find(r => r.id === db.dividas[1].id)?.obrigacaoOrigemId).toBeNull();
    expect(novo.planosDivida[0].ordemManual).toEqual([db.dividas[1].id]);
    expect(novo.metas[0].dividaId).toBeNull(); expect(novo.interacoes[0].vinculo).toBeNull(); expect(novo.tarefas[0].vinculo).toBeNull();
    expect(analisarExclusao(db, { colecao: 'dividas', id: d.id }).avisos.join()).toContain('revise a meta');
  });
  it('cliente em ativo compartilhado perde só sua titularidade e remove participantes externos', () => {
    const db = banco(), clienteId = db.clientes[0].id, outroId = db.clientes[1].id, ativo = db.ativos[0];
    ativo.titulares = [{ clienteId, participacaoBp: 5000 }, { clienteId: outroId, participacaoBp: 5000 }];
    const evento = db.eventos.find(e => e.clienteId !== clienteId)!;
    evento.participantes.push({ tipo: 'cliente', id: clienteId });
    const novo = conferir(db, { colecao: 'clientes', id: clienteId });
    expect(novo.ativos.find(r => r.id === ativo.id)?.titulares).toEqual([{ clienteId: outroId, participacaoBp: 5000 }]);
    expect(novo.eventos.find(r => r.id === evento.id)?.participantes.some(p => p.tipo === 'cliente' && p.id === clienteId)).toBe(false);
  });
});

describe('desfazerPagamentoFatura', () => {
  it('desfazerPagamentoFatura seguido de pagarFatura volta ao mesmo total, com pureza', () => {
    const original = banco();
    const inicial = desfazerPagamentoFatura(original, original.faturas[0].id, { agora }).db, f = inicial.faturas[0];
    const pago = pagarFatura(inicial, f.id, { data: '2026-11-01', agora }).db;
    const antes = structuredClone(pago), total = pago.faturas.find(r => r.id === f.id)!.valorPago;
    const desfeito = desfazerPagamentoFatura(pago, f.id, { agora: depois });
    expect(pago).toEqual(antes);
    expect(desfeito.removidos).toEqual(pago.lancamentos.filter(l => l.faturaId === f.id).map(l => l.id));
    expect(desfeito.db.faturas.find(r => r.id === f.id)).toMatchObject({ status: 'aberta', valorPago: null, pagaEm: null, atualizadoEm: depois });
    expect(desfeito.db.lancamentos).toEqual(pago.lancamentos.filter(l => l.faturaId !== f.id));
    const novo = pagarFatura(desfeito.db, f.id, { data: '2026-11-01', agora: depois }).db;
    expect(novo.faturas.find(r => r.id === f.id)!.valorPago).toBe(total);
    expect(validarIntegridade(novo)).toEqual([]);
  });
  it('fatura inexistente ou já aberta devolve o mesmo objeto e aviso', () => {
    const original = banco(), db = desfazerPagamentoFatura(original, original.faturas[0].id, { agora }).db, antes = structuredClone(db);
    for (const id of ['ausente', db.faturas.find(f => f.status === 'aberta')!.id]) {
      const r = desfazerPagamentoFatura(db, id, { agora: depois });
      expect(r.db).toBe(db); expect(r.avisos).toHaveLength(1); expect(r.removidos).toEqual([]);
    }
    expect(db).toEqual(antes);
  });
  it('fatura parcialmente paga também é reaberta', () => {
    const db = banco(), f = db.faturas[0]; f.status = 'paga_parcialmente';
    db.lancamentos[0].faturaId = f.id;
    const antes = structuredClone(db), r = desfazerPagamentoFatura(db, f.id, { agora: depois });
    expect(db).toEqual(antes); expect(r.removidos).toContain(db.lancamentos[0].id);
    expect(r.db.faturas[0].status).toBe('aberta'); expect(validarIntegridade(r.db)).toEqual([]);
  });
});
