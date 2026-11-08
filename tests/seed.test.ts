import { describe, it, expect } from 'vitest';
import { criarBancoDemonstracao, CATEGORIAS_PADRAO, MODELOS_TAREFA_PADRAO } from '../src/domain/seed';
import { NOMES_COLECOES } from '../src/domain/types';
import type { GscDatabase } from '../src/domain/types';
import { criarInstante, diaNoMes, mesDe, somarMesesChave, ehDataLocalValida, ehMesValido, epochMs, dataLocalDe, ultimoDiaDoMes, diferencaDias } from '../src/domain/dates';
import { aplicarBp, reaisParaCentavos as c } from '../src/domain/money';

for (const hoje of ['2026-11-01', '2027-03-15']) describe(`seed relativo a ${hoje}`, () => {
  const params = { hoje, agora: criarInstante(hoje, '12:00') };
  const db = criarBancoDemonstracao(params);
  const ids = (colecao: keyof GscDatabase) => new Set((db[colecao] as { id: string }[]).map(x => x.id));
  it('é determinístico, completo e independente dos defaults editáveis', () => {
    expect(db).toEqual(criarBancoDemonstracao(params));
    for (const nome of NOMES_COLECOES) {
      expect(Array.isArray(db[nome])).toBe(true);
      expect(ids(nome).size, nome).toBe(db[nome].length);
    }
    expect(db.config.usuarioAtualId).toBe('resp_01');
    expect(db.categorias[0]).not.toBe(CATEGORIAS_PADRAO[0]);
    expect(db.modelosTarefa[0].itens[0]).not.toBe(MODELOS_TAREFA_PADRAO[0].itens[0]);
  });
  it('resolve todas as referências, inclusive vínculos discriminados e ids lógicos', () => {
    const mapa: Record<string, keyof GscDatabase> = { clienteId: 'clientes', responsavelId: 'responsaveis', autorId: 'responsaveis', registradoPorId: 'responsaveis', aplicadoPorId: 'responsaveis', usuarioAtualId: 'responsaveis', familiaId: 'familias', categoriaId: 'categorias', dividaId: 'dividas', imovelId: 'imoveis', ativoId: 'ativos', metaId: 'metas', faturaId: 'faturas', cartaoId: 'cartoes', serieId: 'series', serieAnteriorId: 'series', interacaoId: 'interacoes', eventoId: 'eventos', interacaoOrigemId: 'interacoes', aplicacaoModeloId: 'aplicacoesModelo', modeloId: 'modelosTarefa' };
    const vinculos = { meta: 'metas', divida: 'dividas', imovel: 'imoveis', oportunidade: 'oportunidades', reuniao: 'eventos' } as const;
    const walk = (v: unknown): void => {
      if (Array.isArray(v)) { v.forEach(walk); return; }
      if (!v || typeof v !== 'object') return;
      for (const [key, value] of Object.entries(v)) {
        if (value !== null && mapa[key]) expect(ids(mapa[key]).has(value as string), `${key}: ${value}`).toBe(true);
        if (key === 'posicaoId' && value !== null) expect(db.posicoes.some(p => p.posicaoId === value)).toBe(true);
        if (key === 'vinculo' && value) { const x = value as { tipo: keyof typeof vinculos; id: string }; expect(ids(vinculos[x.tipo]).has(x.id)).toBe(true); }
        if (key === 'tarefaIds') for (const id of value as string[]) expect(ids('tarefas').has(id)).toBe(true);
        if (key === 'ordemManual') for (const id of value as string[]) expect(ids('dividas').has(id)).toBe(true);
        if (key === 'imovelIdsSubjacentes') for (const id of value as string[]) expect(ids('imoveis').has(id)).toBe(true);
        if (key === 'participantes') for (const p of value as { tipo: string; id: string }[]) if (typeof p === 'object') expect(ids(p.tipo === 'cliente' ? 'clientes' : p.tipo === 'contato' ? 'contatos' : 'responsaveis').has(p.id)).toBe(true);
        walk(value);
      }
    };
    walk(db);
    for (const imovel of db.imoveis) expect(db.participacoesImovel.filter(p => p.imovelId === imovel.id).reduce((s, p) => s + p.participacaoBp, 0)).toBeLessThanOrEqual(10000);
    for (const posicaoId of new Set(db.posicoes.map(p => p.posicaoId))) {
      const atual = db.posicoes.filter(p => p.posicaoId === posicaoId).sort((a,b) => b.dataBase.localeCompare(a.dataBase))[0];
      expect(db.alocacoesMeta.filter(a => a.origem.tipo === 'posicao' && a.origem.posicaoId === posicaoId).reduce((s,a) => s + a.valor, 0)).toBeLessThanOrEqual(atual.valorMercado);
    }
  });
  it('mantém dinheiro inteiro e datas válidas, com realizados até hoje', () => {
    const dinheiro = /^(valor|valorTotal|valorPago|valorMercado|valorAlvo|valorAquisicao|valorFiscal|saldoDevedor|principalRemanescente|somaParcelasFuturas|parcela|entrada|valorParcela|custosAdicionais|descontoInformado|previsto|caixa|investimentos|imoveis|outrosBens|dividas|limite|caucao|aluguelContratado|valorMensal|valorMensalReservado|rendaLiquidaMensal|despesasEssenciaisMensais|gastosAjustaveisMensais|reservasDisponiveis|aportePlanejadoMensal|rendaMensal|despesasMensais|pagamentoDividasMensal|encargosMensais|valorProposta)$/;
    const walk = (v: unknown, key = ''): void => {
      if (typeof v === 'number' && dinheiro.test(key)) expect(Number.isSafeInteger(v), key).toBe(true);
      if (typeof v === 'string') {
        if (/^\d{4}-\d{2}-\d{2}T/.test(v)) expect(Number.isFinite(epochMs(v))).toBe(true);
        else if (/^\d{4}-\d{2}-\d{2}$/.test(v)) expect(ehDataLocalValida(v)).toBe(true);
        else if (/^\d{4}-\d{2}$/.test(v)) expect(ehMesValido(v)).toBe(true);
      }
      if (Array.isArray(v)) v.forEach(x => walk(x, key));
      else if (v && typeof v === 'object') Object.entries(v).forEach(([k,x]) => walk(x,k));
    };
    walk(db);
    for (const l of db.lancamentos) { expect(l.valor).toBeGreaterThan(0); expect(l.data <= hoje).toBe(true); }
    for (const x of [...db.movimentosImovel, ...db.comprasCartao, ...db.avaliacoesImovel, ...db.diagnosticos, ...db.propostasRenegociacao]) expect(x.data <= hoje).toBe(true);
    for (const x of [...db.posicoes, ...db.fotografias, ...db.dividas]) expect(x.dataBase <= hoje).toBe(true);
    for (const x of db.interacoes) expect(dataLocalDe(x.ocorridoEm) <= hoje).toBe(true);
    for (const x of db.eventos) { expect(epochMs(x.fim)).toBeGreaterThan(epochMs(x.inicio)); if (x.status === 'realizada') expect(dataLocalDe(x.fim) <= hoje).toBe(true); }
    expect(diferencaDias(db.ativos.find(a => a.id === 'atv_04_caixa')!.dataBase!, hoje)).toBeGreaterThan(60);
  });
  it('materializa seis ocorrências únicas e preserva meses curtos', () => {
    const serie = db.series[0], eventos = db.eventos.filter(e => e.serieId === serie.id);
    expect(eventos).toHaveLength(6);
    expect(new Set(eventos.map(e => `${e.serieId}/${e.ocorrenciaChave}`)).size).toBe(6);
    expect(eventos.some(e => ultimoDiaDoMes(e.ocorrenciaChave!) < 31)).toBe(true);
    for (const e of eventos) {
      expect(e.id).toBe(`${serie.id}--${e.ocorrenciaChave}`);
      expect(e.inicio).toBe(criarInstante(diaNoMes(e.ocorrenciaChave!, 31), '10:00'));
      expect(epochMs(e.fim) - epochMs(e.inicio)).toBe(3600000);
    }
  });
  it('reproduz os números de copropriedade sem duplicar aluguéis no caixa', () => {
    const id = 'imv_familia_praia';
    expect(db.avaliacoesImovel.find(a => a.imovelId === id)!.valor).toBe(c(1000000));
    expect(db.participacoesImovel.filter(p => p.imovelId === id).map(p => p.participacaoBp)).toEqual([5000, 5000]);
    const dividas = db.dividas.filter(x => x.imovelId === id);
    expect(dividas.map(x => x.saldoDevedor)).toEqual([c(200000), c(200000)]);
    expect(new Set(dividas.map(x => x.obrigacaoOrigemId))).toEqual(new Set(['obr_praia_financiamento']));
    for (let n = -5; n <= 0; n++) {
      const m = somarMesesChave(mesDe(hoje), n), movimentos = db.movimentosImovel.filter(x => x.imovelId === id && mesDe(x.data) === m);
      const renda = movimentos.filter(x => x.tipo === 'aluguel_recebido').reduce((s,x) => s+x.valorTotal,0);
      const custos = movimentos.filter(x => x.tipo !== 'aluguel_recebido').reduce((s,x) => s+x.valorTotal,0);
      expect(renda).toBe(c(5000)); expect(custos).toBe(c(1000));
      const pagamento = db.lancamentos.filter(x => x.dividaId === 'div_03_praia' && mesDe(x.data) === m).reduce((s,x) => s+x.valor,0);
      expect(pagamento).toBe(c(1200)); expect(aplicarBp(renda-custos,5000)-pagamento).toBe(c(800));
    }
    expect(db.lancamentos.filter(l => l.imovelId === id).every(l => l.dividaId !== null)).toBe(true);
  });
  it('mantém potenciais sem finanças e os exemplos de contato', () => {
    for (const nome of ['diagnosticos','lancamentos','orcamento','cartoes','comprasCartao','faturas','posicoes','fotografias','participacoesImovel','dividas','propostasRenegociacao','planosDivida','metas','alocacoesMeta','cenarios','revisoesMensais'] as const) expect(db[nome].some(x => ['cli_05','cli_06'].includes(x.clienteId))).toBe(false);
    expect(db.ativos.some(a => a.titulares.some(t => ['cli_05','cli_06'].includes(t.clienteId)))).toBe(false);
    expect(db.interacoes.some(i => i.clienteId === 'cli_06')).toBe(false);
    expect(db.interacoes.some(i => i.tipo === 'nota_interna')).toBe(true);
    const antiga = db.interacoes.find(i => i.id === 'int_01')!;
    expect(diferencaDias(dataLocalDe(antiga.ocorridoEm),hoje)).toBe(40);
    expect(diferencaDias(dataLocalDe(antiga.registradoEm),hoje)).toBe(2);
    expect(antiga.origemRegistro).toBe('colado');
    expect(db.posicoes.some(p => p.clienteId === 'cli_01')).toBe(false);
  });
  it('reconcilia faturas com parcelas e lançamentos por categoria', () => {
    for (const f of db.faturas) {
      const total = db.comprasCartao.filter(p => p.primeiraFatura <= f.mesReferencia && somarMesesChave(p.primeiraFatura,p.parcelas-1) >= f.mesReferencia).reduce((s,p) => s+p.valorTotal/p.parcelas,0);
      const lancamentos = db.lancamentos.filter(l => l.faturaId === f.id);
      expect(f.valorPago).toBe(total);
      expect(lancamentos.reduce((s,l) => s+l.valor,0)).toBe(total);
      expect(lancamentos.every(l => l.tipo === 'despesa' && l.origem === 'cartao' && l.categoriaId !== null)).toBe(true);
    }
  });
});



describe('cenários financeiros e operação CRM', () => {
  const hoje = '2026-11-01';
  const db = criarBancoDemonstracao({ hoje, agora: criarInstante(hoje, '12:00') });
  it('demonstra déficit, superávit e histórico mensal completo', () => {
    for (const clienteId of ['cli_01', 'cli_02']) {
      const itens = db.orcamento.filter(o => o.clienteId === clienteId && o.mes === mesDe(hoje));
      const renda = itens.filter(o => db.categorias.find(c => c.id === o.categoriaId)!.grupo.startsWith('receita')).reduce((s,o) => s+o.previsto,0);
      const gastos = itens.filter(o => !db.categorias.find(c => c.id === o.categoriaId)!.grupo.startsWith('receita')).reduce((s,o) => s+o.previsto,0);
      const servico = db.dividas.filter(d => d.clienteId === clienteId).reduce((s,d) => s+(d.parcela ?? 0),0);
      if (clienteId === 'cli_01') expect(renda-gastos-servico).toBeLessThan(0);
      else expect(renda-gastos-servico).toBeGreaterThan(c(1500));
      expect(new Set(db.orcamento.filter(o => o.clienteId === clienteId).map(o => o.mes)).size).toBe(12);
    }
    for (const posicaoId of new Set(db.posicoes.map(p => p.posicaoId))) {
      expect(db.posicoes.filter(p => p.posicaoId === posicaoId)).toHaveLength(6);
    }
    expect(new Set(db.posicoes.filter(p => p.clienteId === 'cli_03').map(p => p.posicaoId)).size).toBeGreaterThanOrEqual(6);
    expect(db.ativos.filter(a => a.titulares.some(t => t.clienteId === 'cli_01')).reduce((s,a) => s+(a.valor ?? 0),0)-db.dividas.filter(d => d.clienteId === 'cli_01').reduce((s,d) => s+(d.saldoDevedor ?? 0),0)).toBeLessThan(0);
  });
  it('cobre o funil, prazos, histórico de modelo e conflitos de agenda', () => {
    expect(new Set(db.oportunidades.map(o => o.etapa)).size).toBe(7);
    expect(new Set(db.tarefas.map(t => t.status)).size).toBe(5);
    expect(db.tarefas.some(t => t.prazo === null && t.clienteId === null)).toBe(true);
    expect(db.tarefas.some(t => t.status === 'aguardando_cliente' && t.prazo?.tipo === 'data' && t.prazo.data < hoje)).toBe(true);
    expect(db.tarefas.some(t => t.prazo?.tipo === 'instante' && dataLocalDe(t.prazo.instante) === hoje)).toBe(true);
    for (const a of db.aplicacoesModelo) {
      expect(a.tarefaIds).toHaveLength(db.modelosTarefa.find(m => m.id === a.modeloId)!.itens.length);
      expect(a.tarefaIds.every(id => db.tarefas.find(t => t.id === id)!.aplicacaoModeloId === a.id)).toBe(true);
    }
    const [a,b] = ['evt_sobreposta_a','evt_sobreposta_b'].map(id => db.eventos.find(e => e.id === id)!);
    expect(a.responsavelId).toBe(b.responsavelId);
    expect(epochMs(a.inicio) < epochMs(b.fim) && epochMs(b.inicio) < epochMs(a.fim)).toBe(true);
    expect(db.eventos.find(e => e.id === 'evt_reagendada')!.historico.some(h => h.acao === 'reagendado')).toBe(true);
    const realizada = db.eventos.find(e => e.id === 'evt_realizada')!;
    expect(db.interacoes.find(i => i.id === realizada.interacaoId)!.eventoId).toBe(realizada.id);
    expect(new Set(db.interacoes.filter(i => i.tipo === 'contato').map(i => i.canal)).size).toBe(5);
  });
});

it('projeta as três dívidas de cli_01 com o valor do plano e preserva a incompletude de cli_04', async () => {
  const {simularEstrategia}=await import('../src/domain/calc');
  const db=criarBancoDemonstracao({hoje:'2026-11-01',agora:'2026-11-01T12:00:00-03:00'}),plano=db.planosDivida.find(x=>x.clienteId==='cli_01')!;
  const r=simularEstrategia(db,'cli_01',{estrategia:plano.estrategia,valorMensalDisponivel:plano.valorMensalReservado});
  expect(r.excluidas).toEqual([]);expect(r.porDivida).toHaveLength(3);expect(r.viavel).toBe(true);
  expect(db.dividas.filter(x=>x.clienteId==='cli_03').every(x=>x.encargosMensais===0)).toBe(true);
  expect(db.dividas.find(x=>x.clienteId==='cli_04')).toMatchObject({taxaPercentual:null,encargosMensais:null});
});

it('preenche o período de referência de todos os movimentos demonstrativos', () => {
 const db = criarBancoDemonstracao({ hoje: '2026-11-01', agora: '2026-11-01T12:00:00-03:00' });
 expect(db.movimentosImovel.length).toBeGreaterThan(0);
 for (const m of db.movimentosImovel) {
  expect(m.periodoReferencia).toBe(['aluguel_recebido', 'administracao', 'condominio', 'iptu'].includes(m.tipo) ? 'mensal' : 'avulso');
 }
 expect(db.movimentosImovel.filter(m => m.imovelId === 'imv_03_apto' && m.tipo === 'iptu').every(m => m.periodoReferencia === 'mensal')).toBe(true);
});
