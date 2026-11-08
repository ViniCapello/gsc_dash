import { NOMES_COLECOES } from './types';
import type { GscDatabase, Id, Instant, NomeColecao, Registro, TipoVinculo } from './types';
import { parcelasCompra } from './calc/cartao';

/** todoHistorico só vale para 'posicoes': remove todas as datas-base do mesmo posicaoId. */
export interface AlvoExclusao { colecao: NomeColecao; id: Id; todoHistorico?: boolean }
export interface EfeitoExclusao {
  colecao: NomeColecao
  /** Registros apagados (o próprio alvo vem primeiro, na coleção do alvo). */
  removidos: Id[]
  /** Registros que continuam, mas perdem a referência a algo removido. */
  desvinculados: Id[]
}
export interface AnaliseExclusao {
  alvo: AlvoExclusao
  encontrado: boolean
  permitido: boolean
  bloqueios: string[]
  avisos: string[]
  efeitos: EfeitoExclusao[]
}

/** Planeja primeiro as remoções transitivas; só depois limpa as referências sobreviventes. */
function planejar(db: GscDatabase, alvo: AlvoExclusao, agora: Instant) {
  const nova = structuredClone(db);
  const removidos = Object.fromEntries(NOMES_COLECOES.map(c => [c, new Set<Id>()])) as Record<NomeColecao, Set<Id>>;
  const avisos = new Set<string>(), bloqueios = new Set<string>();
  const encontrado = db[alvo.colecao].some(r => r.id === alvo.id);
  const tem = (c: NomeColecao, id: Id | null) => id !== null && removidos[c].has(id);
  function remover(c: NomeColecao, id: Id, direto = false): void {
    if (tem(c, id) || !db[c].some(r => r.id === id)) return;
    removidos[c].add(id);
    switch (c) {
      case 'lancamentos': {
        const r = db.lancamentos.find(r => r.id === id)!;
        if (direto && r.faturaId) {
          const mes = db.faturas.find(f => f.id === r.faturaId)?.mesReferencia;
          bloqueios.add(`Lançamento gerado pelo pagamento da fatura ${mes ? `${mes.slice(5)}/${mes.slice(0, 4)}` : ''}; desfaça o pagamento da fatura antes de excluir.`);
        }
        if (r.grupoPagamentoId) {
          avisos.add('O grupo inteiro de pagamento será removido; o saldo da dívida não é recalculado.');
          db.lancamentos.filter(l => l.grupoPagamentoId === r.grupoPagamentoId).forEach(l => remover(c, l.id, direto));
        }
        break;
      }
      case 'categorias': {
        const n = db.lancamentos.filter(r => r.categoriaId === id).length;
        const o = db.orcamento.filter(r => r.categoriaId === id).length;
        const p = db.comprasCartao.filter(r => r.categoriaId === id).length;
        if (n + o + p) bloqueios.add(`Categoria usada em ${n} lançamentos, ${o} itens de orçamento e ${p} compras de cartão; desative a categoria em vez de excluir.`);
        avisos.add('Categorias são compartilhadas por todos os clientes.');
        break;
      }
      case 'comprasCartao': {
        const r = db.comprasCartao.find(r => r.id === id)!;
        if (direto && db.faturas.some(f => f.cartaoId === r.cartaoId && f.status !== 'aberta' && parcelasCompra(r).some(p => p.mes === f.mesReferencia))) bloqueios.add('A compra possui parcela em fatura paga ou parcialmente paga; desfaça o pagamento da fatura antes de excluir.');
        break;
      }
      case 'cartoes':
        db.comprasCartao.filter(r => r.cartaoId === id).forEach(r => remover('comprasCartao', r.id));
        db.faturas.filter(r => r.cartaoId === id).forEach(r => remover('faturas', r.id));
        break;
      case 'faturas':
        if (direto && db.faturas.find(r => r.id === id)!.status !== 'aberta') bloqueios.add('Desfaça o pagamento da fatura antes de excluir.');
        break;
      case 'ativos':
        db.alocacoesMeta.filter(r => r.origem.tipo === 'ativo' && r.origem.ativoId === id).forEach(r => remover('alocacoesMeta', r.id));
        break;
      case 'posicoes': {
        const r = db.posicoes.find(r => r.id === id)!;
        if (direto && alvo.todoHistorico) db.posicoes.filter(p => p.posicaoId === r.posicaoId).forEach(p => remover(c, p.id));
        break;
      }
      case 'imoveis':
        if (db.participacoesImovel.filter(r => r.imovelId === id).length > 1) avisos.add('O imóvel possui outros proprietários e será removido para todos.');
        for (const col of ['participacoesImovel', 'avaliacoesImovel', 'contratosLocacao', 'vacancias', 'movimentosImovel'] as const) db[col].filter(r => r.imovelId === id).forEach(r => remover(col, r.id));
        break;
      case 'participacoesImovel': {
        const r = db.participacoesImovel.find(r => r.id === id)!;
        if (direto && db.participacoesImovel.filter(p => p.imovelId === r.imovelId).length === 1) bloqueios.add('Esta é a única participação do imóvel; exclua o imóvel em vez da participação.');
        break;
      }
      case 'dividas':
        db.propostasRenegociacao.filter(r => r.dividaId === id).forEach(r => remover('propostasRenegociacao', r.id));
        break;
      case 'metas':
        db.alocacoesMeta.filter(r => r.metaId === id).forEach(r => remover('alocacoesMeta', r.id));
        break;
      case 'interacoes':
        if (db.interacoes.find(r => r.id === id)!.tipo === 'contato') avisos.add('O último contato do cliente pode mudar.');
        break;
      case 'eventos':
        if (direto && db.eventos.find(r => r.id === id)!.serieId !== null) bloqueios.add('Cancele a ocorrência ou exclua a série; a série regeneraria a ocorrência excluída.');
        if (db.interacoes.some(r => r.eventoId === id) || db.eventos.find(r => r.id === id)!.interacaoId) avisos.add('A conversa ligada ao evento continua na linha do tempo.');
        break;
      case 'series':
        db.eventos.filter(r => r.serieId === id && (r.status === 'agendada' || r.status === 'cancelada')).forEach(r => remover('eventos', r.id));
        break;
      case 'modelosTarefa':
        db.aplicacoesModelo.filter(r => r.modeloId === id).forEach(r => remover('aplicacoesModelo', r.id));
        break;
      case 'responsaveis': {
        const referencia = (v: unknown): boolean => {
          if (Array.isArray(v)) return v.some(referencia);
          if (!v || typeof v !== 'object') return false;
          const r = v as Record<string, unknown>;
          return Object.entries(r).some(([k, v]) => (['responsavelId', 'autorId', 'registradoPorId', 'aplicadoPorId', 'usuarioAtualId'].includes(k) && v === id) || (r.tipo === 'responsavel' && k === 'id' && v === id) || referencia(v));
        };
        if (referencia(db)) bloqueios.add('O responsável possui referências, inclusive em configurações ou históricos; desative o responsável em vez de excluir.');
        break;
      }
      case 'clientes':
        avisos.add('Prefira arquivar: o cadastro sai da lista ativa e todo o histórico é preservado. Excluir apaga o cadastro e os registros listados.');
        if (db.contratosFee.some(r => r.clienteId === id) || db.comissoes.some(r => r.clienteId === id)) avisos.add('Os contratos de fee e as comissões do cliente vão junto na exclusão.');
        for (const col of NOMES_COLECOES) for (const r of db[col]) if ('clienteId' in r && r.clienteId === id) remover(col, r.id);
        for (const r of db.ativos) if (r.titulares.some(t => t.clienteId === id) && r.titulares.every(t => t.clienteId === id || tem('clientes', t.clienteId))) remover('ativos', r.id);
        for (const r of db.imoveis) if (db.participacoesImovel.some(p => p.imovelId === r.id && tem('participacoesImovel', p.id)) && db.participacoesImovel.filter(p => p.imovelId === r.id).every(p => tem('participacoesImovel', p.id))) remover('imoveis', r.id);
        break;
      case 'fotografias': avisos.add('O mês da fotografia sai da evolução patrimonial.'); break;
      case 'orcamento': case 'diagnosticos': case 'avaliacoesImovel': case 'contratosLocacao':
      case 'vacancias': case 'movimentosImovel': case 'propostasRenegociacao': case 'planosDivida':
      case 'alocacoesMeta': case 'cenarios': case 'revisoesMensais': case 'contatos': case 'tarefas':
      case 'oportunidades': case 'aplicacoesModelo': case 'familias': case 'contratosFee': case 'comissoes': break;
      default: { const impossivel: never = c; throw new Error(`Coleção desconhecida: ${impossivel}`); }
    }
  }
  if (encontrado) remover(alvo.colecao, alvo.id, true);
  const posicoesExtintas = new Set(db.posicoes.filter(p => tem('posicoes', p.id) && !db.posicoes.some(o => o.posicaoId === p.posicaoId && !tem('posicoes', o.id))).map(p => p.posicaoId));
  db.alocacoesMeta.filter(r => r.origem.tipo === 'posicao' && posicoesExtintas.has(r.origem.posicaoId)).forEach(r => remover('alocacoesMeta', r.id));
  // Uma compra pode deixar várias faturas abertas vazias, inclusive em meses futuros.
  const cartoesAfetados = new Set(db.comprasCartao.filter(r => tem('comprasCartao', r.id)).map(r => r.cartaoId));
  db.faturas.filter(f => f.status === 'aberta' && cartoesAfetados.has(f.cartaoId) && !db.lancamentos.some(l => l.faturaId === f.id && !tem('lancamentos', l.id)) && !db.comprasCartao.some(c => c.cartaoId === f.cartaoId && !tem('comprasCartao', c.id) && parcelasCompra(c).some(p => p.mes === f.mesReferencia))).forEach(f => remover('faturas', f.id));

  function editar<C extends NomeColecao>(c: C, fn: (r: GscDatabase[C][number]) => void) {
    for (const r of nova[c]) if (!tem(c, r.id)) fn(r);
  }
  const vinculos: Record<TipoVinculo, NomeColecao> = { imovel: 'imoveis', divida: 'dividas', meta: 'metas', reuniao: 'eventos', oportunidade: 'oportunidades' };
  for (const c of ['interacoes', 'tarefas'] as const) editar(c, r => { if (r.vinculo && tem(vinculos[r.vinculo.tipo], r.vinculo.id)) r.vinculo = null; });
  editar('lancamentos', r => {
    for (const [campo, col] of [['ativoId', 'ativos'], ['imovelId', 'imoveis'], ['dividaId', 'dividas'], ['metaId', 'metas'], ['faturaId', 'faturas']] as const) if (tem(col, r[campo])) {
      if (campo === 'dividaId') avisos.add('Os pagamentos da dívida continuam no fluxo de caixa, sem vínculo com a dívida.');
      if (campo === 'faturaId') avisos.add('Os lançamentos da fatura continuam no fluxo de caixa, sem vínculo com a fatura.');
      r[campo] = null;
    }
    if (r.posicaoId && posicoesExtintas.has(r.posicaoId)) r.posicaoId = null;
  });
  editar('ativos', r => { r.imovelIdsSubjacentes = r.imovelIdsSubjacentes.filter(id => !tem('imoveis', id)); r.titulares = r.titulares.filter(t => !tem('clientes', t.clienteId)); });
  editar('dividas', r => { if (tem('imoveis', r.imovelId)) r.imovelId = null; if (tem('dividas', r.obrigacaoOrigemId)) r.obrigacaoOrigemId = null; });
  editar('metas', r => { if (tem('dividas', r.dividaId)) { r.dividaId = null; if (r.categoria === 'sair_divida') avisos.add('A meta de sair da dívida ficará sem dívida vinculada; revise a meta.'); } });
  editar('planosDivida', r => { r.ordemManual = r.ordemManual.filter(id => !tem('dividas', id)); });
  editar('cenarios', r => { r.aportesPorMeta = r.aportesPorMeta.filter(p => !tem('metas', p.metaId)); });
  editar('movimentosImovel', r => {
    if (r.rateio.modo === 'explicito') {
      const partes = r.rateio.partes.filter(p => !tem('clientes', p.clienteId) && !db.participacoesImovel.some(t => t.imovelId === r.imovelId && t.clienteId === p.clienteId && tem('participacoesImovel', t.id)));
      if (partes.length !== r.rateio.partes.length) { r.rateio.partes = partes; avisos.add('Os rateios explícitos perderão a parte do cliente removido; revise a distribuição dos valores.'); }
    }
  });
  editar('eventos', r => {
    r.participantes = r.participantes.filter(p => !tem(p.tipo === 'cliente' ? 'clientes' : p.tipo === 'contato' ? 'contatos' : 'responsaveis', p.id));
    if (tem('interacoes', r.interacaoId)) r.interacaoId = null;
    if (tem('series', r.serieId)) {
      r.serieId = null; r.ocorrenciaChave = null; r.excecaoSerie = false;
      avisos.add('Ocorrências realizadas ou não realizadas continuam na agenda como eventos avulsos.');
    }
  });
  editar('interacoes', r => { if (tem('eventos', r.eventoId)) r.eventoId = null; });
  editar('tarefas', r => { if (tem('interacoes', r.interacaoOrigemId)) r.interacaoOrigemId = null; if (tem('aplicacoesModelo', r.aplicacaoModeloId)) r.aplicacaoModeloId = null; });
  editar('aplicacoesModelo', r => { r.tarefaIds = r.tarefaIds.filter(id => !tem('tarefas', id)); });
  editar('series', r => { if (tem('series', r.serieAnteriorId)) r.serieAnteriorId = null; });
  editar('clientes', r => { if (tem('familias', r.familiaId)) r.familiaId = null; });
  const efeitos: EfeitoExclusao[] = [];
  for (const c of [alvo.colecao, ...NOMES_COLECOES.filter(c => c !== alvo.colecao)]) {
    const originais = new Map<Id, Registro>(db[c].map(r => [r.id, r]));
    const desvinculados: Id[] = [];
    const registros = (nova[c] as Registro[]).filter(r => !tem(c, r.id));
    for (const r of registros) if (JSON.stringify(r) !== JSON.stringify(originais.get(r.id))) { r.atualizadoEm = agora; desvinculados.push(r.id); }
    // Todas as coleções preservam seu tipo: apenas filtramos registros existentes.
    (nova[c] as Registro[]) = registros;
    if (removidos[c].size || desvinculados.length) efeitos.push({ colecao: c, removidos: [...removidos[c]], desvinculados });
  }
  const analise: AnaliseExclusao = { alvo, encontrado, permitido: encontrado && bloqueios.size === 0, bloqueios: [...bloqueios], avisos: [...avisos], efeitos: bloqueios.size ? [] : efeitos };
  return { nova, analise };
}

export function analisarExclusao(db: GscDatabase, alvo: AlvoExclusao): AnaliseExclusao {
  return planejar(db, alvo, db.atualizadoEm).analise;
}
/** Aplica exatamente o que analisarExclusao descreve. Se não permitido, devolve o MESMO objeto db. */
export function excluirComDependencias(db: GscDatabase, alvo: AlvoExclusao, agora: Instant): GscDatabase {
  const { nova, analise } = planejar(db, alvo, agora);
  return analise.permitido ? nova : db;
}
