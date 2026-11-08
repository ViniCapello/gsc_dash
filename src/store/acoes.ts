import {
  desfazerPagamentoFatura,
  excluirComDependencias,
  novoId,
  type AlvoExclusao,
  type AplicacaoModelo,
  type CanalInteracao,
  type Cliente,
  type EtapaFunil,
  type Evento,
  type GscDatabase,
  type Id,
  type Instant,
  type Interacao,
  type NomeColecao,
  type Oportunidade,
  type ParticipanteEvento,
  type PrazoTarefa,
  type Prioridade,
  type SerieRecorrente,
  type StatusEvento,
  type StatusTarefa,
  type Tarefa,
  type TipoEvento,
  type TipoTarefa,
  type Vinculo,
} from '../domain'
import {
  alterarSerieAPartirDe as alterarSerieCrm,
  cancelarSerieAPartirDe as cancelarSerieCrm,
  criarSerie as criarSerieCrm,
  type ItemPrevisto,
  type MudancasSerie,
} from '../crm'

// Todas as ações são funções puras: recebem a base e devolvem uma nova base.
// `ctx.autorId` é o responsável demonstrativo selecionado (não é usuário autenticado).

export interface Contexto {
  agora: Instant
  autorId: Id
}

export type RegistroDe<K extends NomeColecao> = GscDatabase[K][number]

function lista<K extends NomeColecao>(db: GscDatabase, colecao: K): RegistroDe<K>[] {
  return db[colecao] as unknown as RegistroDe<K>[]
}

function comLista<K extends NomeColecao>(db: GscDatabase, colecao: K, itens: RegistroDe<K>[]): GscDatabase {
  return { ...db, [colecao]: itens } as GscDatabase
}

/** Insere ou substitui pelo id, cuidando das datas de criação/atualização. */
export function salvarRegistro<K extends NomeColecao>(
  db: GscDatabase,
  colecao: K,
  registro: RegistroDe<K>,
  ctx: Contexto,
): GscDatabase {
  const itens = lista(db, colecao)
  const existente = itens.find((r) => r.id === registro.id)
  if (existente) {
    const atualizado = { ...registro, criadoEm: existente.criadoEm, atualizadoEm: ctx.agora } as RegistroDe<K>
    return comLista(db, colecao, itens.map((r) => (r.id === registro.id ? atualizado : r)))
  }
  const novo = { ...registro, criadoEm: ctx.agora, atualizadoEm: ctx.agora } as RegistroDe<K>
  return comLista(db, colecao, [...itens, novo])
}

export function removerRegistro<K extends NomeColecao>(db: GscDatabase, colecao: K, id: Id): GscDatabase {
  return comLista(db, colecao, lista(db, colecao).filter((r) => r.id !== id))
}

/**
 * Exclusão pelas regras do domínio: remove o registro e o que depende dele e limpa os vínculos,
 * sem deixar referência quebrada. Exclusão bloqueada devolve a mesma base (nada muda).
 * Use analisarExclusao antes para mostrar o impacto ao usuário.
 */
export function excluirRegistro(db: GscDatabase, alvo: AlvoExclusao, ctx: Contexto): GscDatabase {
  return excluirComDependencias(db, alvo, ctx.agora)
}

/** Desfaz o pagamento da fatura: apaga as despesas geradas e a fatura volta a ficar aberta. */
export function desfazerPagamentoDaFatura(db: GscDatabase, faturaId: Id, ctx: Contexto): GscDatabase {
  return desfazerPagamentoFatura(db, faturaId, { agora: ctx.agora }).db
}

function substituir<K extends NomeColecao>(
  db: GscDatabase,
  colecao: K,
  id: Id,
  fn: (r: RegistroDe<K>) => RegistroDe<K>,
): GscDatabase {
  return comLista(db, colecao, lista(db, colecao).map((r) => (r.id === id ? fn(r) : r)))
}

// ---------------------------------------------------------------- Clientes

export type DadosCliente = Omit<
  Cliente,
  'id' | 'criadoEm' | 'atualizadoEm' | 'historicoStatus' | 'arquivado' | 'arquivadoEm' | 'dataCadastro'
> & { dataCadastro?: Cliente['dataCadastro'] }

export function criarCliente(db: GscDatabase, dados: DadosCliente, ctx: Contexto): { db: GscDatabase; id: Id } {
  const id = novoId('cli')
  const cliente: Cliente = {
    ...dados,
    id,
    criadoEm: ctx.agora,
    atualizadoEm: ctx.agora,
    dataCadastro: dados.dataCadastro ?? ctx.agora.slice(0, 10),
    arquivado: false,
    arquivadoEm: null,
    historicoStatus: [{ em: ctx.agora, de: null, para: dados.status, autorId: ctx.autorId }],
  }
  return { db: { ...db, clientes: [...db.clientes, cliente] }, id }
}

/** Editar mantém o mesmo id: converter potencial em ativo preserva histórico, tarefas e finanças. */
export function editarCliente(db: GscDatabase, id: Id, mudancas: Partial<DadosCliente>, ctx: Contexto): GscDatabase {
  return substituir(db, 'clientes', id, (c) => {
    const historicoStatus =
      mudancas.status && mudancas.status !== c.status
        ? [...c.historicoStatus, { em: ctx.agora, de: c.status, para: mudancas.status, autorId: ctx.autorId }]
        : c.historicoStatus
    return { ...c, ...mudancas, id: c.id, historicoStatus, atualizadoEm: ctx.agora }
  })
}

/** Arquivar tira o cadastro da lista ativa sem apagar histórico nem vínculos financeiros. */
export function arquivarCliente(db: GscDatabase, id: Id, arquivar: boolean, ctx: Contexto): GscDatabase {
  return substituir(db, 'clientes', id, (c) => ({ ...c, arquivado: arquivar, arquivadoEm: arquivar ? ctx.agora : null, atualizadoEm: ctx.agora }))
}

// ---------------------------------------------------------------- Interações

export interface DadosInteracao {
  clienteId: Id
  tipo: Interacao['tipo']
  canal: CanalInteracao | null
  ocorridoEm: Instant
  assunto: string
  resumo: string
  participantes: string[]
  decisoes: string | null
  proximoPasso: string | null
  origemRegistro: 'digitado' | 'colado'
  vinculo: Vinculo | null
  eventoId?: Id | null
}

export function registrarInteracao(db: GscDatabase, dados: DadosInteracao, ctx: Contexto): { db: GscDatabase; id: Id } {
  const id = novoId('int')
  const interacao: Interacao = {
    id,
    criadoEm: ctx.agora,
    atualizadoEm: ctx.agora,
    clienteId: dados.clienteId,
    tipo: dados.tipo,
    canal: dados.tipo === 'nota_interna' ? null : dados.canal,
    ocorridoEm: dados.ocorridoEm,
    registradoEm: ctx.agora,
    assunto: dados.assunto,
    resumo: dados.resumo,
    participantes: dados.participantes,
    registradoPorId: ctx.autorId,
    decisoes: dados.decisoes,
    proximoPasso: dados.proximoPasso,
    origemRegistro: dados.origemRegistro,
    vinculo: dados.vinculo,
    eventoId: dados.eventoId ?? null,
    historicoEdicoes: [],
  }
  return { db: { ...db, interacoes: [...db.interacoes, interacao] }, id }
}

const CAMPOS_INTERACAO = ['tipo', 'canal', 'ocorridoEm', 'assunto', 'resumo', 'participantes', 'decisoes', 'proximoPasso', 'vinculo'] as const

/** Edição registra autor, data e campos alterados; identificador e cliente não mudam. */
export function editarInteracao(
  db: GscDatabase,
  id: Id,
  mudancas: Partial<Omit<DadosInteracao, 'clienteId' | 'origemRegistro' | 'eventoId'>>,
  ctx: Contexto,
): GscDatabase {
  return substituir(db, 'interacoes', id, (i) => {
    const campos = CAMPOS_INTERACAO.filter(
      (c) => c in mudancas && JSON.stringify(mudancas[c as keyof typeof mudancas]) !== JSON.stringify(i[c]),
    )
    if (!campos.length) return i
    const tipo = mudancas.tipo ?? i.tipo
    return {
      ...i,
      ...mudancas,
      canal: tipo === 'nota_interna' ? null : (mudancas.canal ?? i.canal),
      id: i.id,
      clienteId: i.clienteId,
      atualizadoEm: ctx.agora,
      historicoEdicoes: [...i.historicoEdicoes, { em: ctx.agora, autorId: ctx.autorId, campos: [...campos] }],
    }
  })
}

// ---------------------------------------------------------------- Tarefas

export interface DadosTarefa {
  titulo: string
  descricao: string | null
  clienteId: Id | null
  responsavelId: Id
  tipo: TipoTarefa
  prazo: PrazoTarefa | null
  prioridade: Prioridade
  status?: StatusTarefa
  vinculo: Vinculo | null
  interacaoOrigemId?: Id | null
  aplicacaoModeloId?: Id | null
}

export function novaTarefa(dados: DadosTarefa, ctx: Contexto, id: Id = novoId('tar')): Tarefa {
  const status = dados.status ?? 'pendente'
  return {
    id,
    criadoEm: ctx.agora,
    atualizadoEm: ctx.agora,
    titulo: dados.titulo,
    descricao: dados.descricao,
    clienteId: dados.clienteId,
    responsavelId: dados.responsavelId,
    tipo: dados.tipo,
    prazo: dados.prazo,
    prioridade: dados.prioridade,
    status,
    concluidaEm: status === 'concluida' ? ctx.agora : null,
    canceladaEm: status === 'cancelada' ? ctx.agora : null,
    vinculo: dados.vinculo,
    interacaoOrigemId: dados.interacaoOrigemId ?? null,
    aplicacaoModeloId: dados.aplicacaoModeloId ?? null,
    historico: [{ em: ctx.agora, autorId: ctx.autorId, acao: 'criada', de: null, para: status }],
  }
}

export function criarTarefa(db: GscDatabase, dados: DadosTarefa, ctx: Contexto): { db: GscDatabase; id: Id } {
  const tarefa = novaTarefa(dados, ctx)
  return { db: { ...db, tarefas: [...db.tarefas, tarefa] }, id: tarefa.id }
}

function descreverPrazo(p: PrazoTarefa | null): string | null {
  if (!p) return null
  return p.tipo === 'data' ? p.data : p.instante
}

export function editarTarefa(db: GscDatabase, id: Id, mudancas: Partial<Omit<DadosTarefa, 'status'>>, ctx: Contexto): GscDatabase {
  return substituir(db, 'tarefas', id, (t) => {
    const historico = [...t.historico]
    if ('prazo' in mudancas && descreverPrazo(mudancas.prazo ?? null) !== descreverPrazo(t.prazo)) {
      historico.push({ em: ctx.agora, autorId: ctx.autorId, acao: 'reagendada', de: descreverPrazo(t.prazo), para: descreverPrazo(mudancas.prazo ?? null) })
    }
    const outros = Object.keys(mudancas).filter((k) => k !== 'prazo')
    if (outros.length) historico.push({ em: ctx.agora, autorId: ctx.autorId, acao: 'editada', de: null, para: outros.join(', ') })
    return { ...t, ...mudancas, id: t.id, historico, atualizadoEm: ctx.agora }
  })
}

/** Concluir/cancelar preserva o histórico; reabrir mantém o registro anterior no histórico. */
export function mudarStatusTarefa(db: GscDatabase, id: Id, status: StatusTarefa, ctx: Contexto): GscDatabase {
  return substituir(db, 'tarefas', id, (t) => {
    if (t.status === status) return t
    return {
      ...t,
      status,
      concluidaEm: status === 'concluida' ? ctx.agora : null,
      canceladaEm: status === 'cancelada' ? ctx.agora : null,
      atualizadoEm: ctx.agora,
      historico: [...t.historico, { em: ctx.agora, autorId: ctx.autorId, acao: 'status', de: t.status, para: status }],
    }
  })
}

// ---------------------------------------------------------------- Eventos

export interface DadosEvento {
  titulo: string
  tipo: TipoEvento
  clienteId: Id | null
  responsavelId: Id
  participantes: ParticipanteEvento[]
  inicio: Instant
  fim: Instant
  local: string | null
  link: string | null
  assunto: string | null
  observacoes: string | null
  bloqueiaAgenda: boolean
}

export function criarEvento(db: GscDatabase, dados: DadosEvento, ctx: Contexto): { db: GscDatabase; id: Id } {
  const id = novoId('evt')
  const evento: Evento = {
    ...dados,
    id,
    criadoEm: ctx.agora,
    atualizadoEm: ctx.agora,
    status: 'agendada',
    serieId: null,
    ocorrenciaChave: null,
    excecaoSerie: false,
    interacaoId: null,
    historico: [{ em: ctx.agora, autorId: ctx.autorId, acao: 'criado', de: null, para: dados.inicio }],
  }
  return { db: { ...db, eventos: [...db.eventos, evento] }, id }
}

/**
 * Reagendar altera o MESMO evento e registra a mudança; nunca cria uma segunda reunião ativa.
 * Numa série, a alteração vale só para esta ocorrência (vira exceção da série).
 */
export function editarEvento(db: GscDatabase, id: Id, mudancas: Partial<DadosEvento>, ctx: Contexto): GscDatabase {
  return substituir(db, 'eventos', id, (e) => {
    const historico = [...e.historico]
    const novoInicio = mudancas.inicio ?? e.inicio
    const novoFim = mudancas.fim ?? e.fim
    const mudouHorario = novoInicio !== e.inicio || novoFim !== e.fim
    if (mudouHorario) historico.push({ em: ctx.agora, autorId: ctx.autorId, acao: 'reagendado', de: e.inicio, para: novoInicio })
    const outros = Object.keys(mudancas).filter((k) => k !== 'inicio' && k !== 'fim')
    if (outros.length) historico.push({ em: ctx.agora, autorId: ctx.autorId, acao: 'editado', de: null, para: outros.join(', ') })
    return {
      ...e,
      ...mudancas,
      id: e.id,
      excecaoSerie: e.serieId ? e.excecaoSerie || mudouHorario : false,
      atualizadoEm: ctx.agora,
      historico,
    }
  })
}

export function mudarStatusEvento(db: GscDatabase, id: Id, status: StatusEvento, ctx: Contexto): GscDatabase {
  return substituir(db, 'eventos', id, (e) =>
    e.status === status
      ? e
      : { ...e, status, atualizadoEm: ctx.agora, historico: [...e.historico, { em: ctx.agora, autorId: ctx.autorId, acao: 'status', de: e.status, para: status }] },
  )
}

export interface ResumoReuniao {
  assunto: string
  resumo: string
  participantes: string[]
  decisoes: string | null
  proximoPasso: string | null
  canal: CanalInteracao
}

/** Marca a reunião como realizada e registra o resumo informado pelo consultor (nada é inventado). */
export function registrarReuniaoRealizada(
  db: GscDatabase,
  eventoId: Id,
  resumo: ResumoReuniao,
  ctx: Contexto,
): { db: GscDatabase; interacaoId: Id | null } {
  const evento = db.eventos.find((e) => e.id === eventoId)
  if (!evento || !evento.clienteId) return { db: mudarStatusEvento(db, eventoId, 'realizada', ctx), interacaoId: null }
  const comStatus = mudarStatusEvento(db, eventoId, 'realizada', ctx)
  const { db: comInteracao, id } = registrarInteracao(
    comStatus,
    {
      clienteId: evento.clienteId,
      tipo: 'contato',
      canal: resumo.canal,
      ocorridoEm: evento.inicio,
      assunto: resumo.assunto,
      resumo: resumo.resumo,
      participantes: resumo.participantes,
      decisoes: resumo.decisoes,
      proximoPasso: resumo.proximoPasso,
      origemRegistro: 'digitado',
      vinculo: { tipo: 'reuniao', id: eventoId },
      eventoId,
    },
    ctx,
  )
  return { db: substituir(comInteracao, 'eventos', eventoId, (e) => ({ ...e, interacaoId: id })), interacaoId: id }
}

// ---------------------------------------------------------------- Séries recorrentes

export type DadosSerie = Omit<SerieRecorrente, 'id' | 'criadoEm' | 'atualizadoEm' | 'status' | 'serieAnteriorId'>

export function criarSerieRecorrente(db: GscDatabase, dados: DadosSerie, ctx: Contexto): { db: GscDatabase; id: Id } {
  const id = novoId('ser')
  const serie: SerieRecorrente = { ...dados, id, criadoEm: ctx.agora, atualizadoEm: ctx.agora, status: 'ativa', serieAnteriorId: null }
  return { db: criarSerieCrm(db, serie, ctx), id }
}

export function alterarSerieAPartirDe(db: GscDatabase, serieId: Id, mes: string, mudancas: MudancasSerie, ctx: Contexto): GscDatabase {
  return alterarSerieCrm(db, serieId, mes, mudancas, ctx, novoId('ser'))
}

export function cancelarSerieAPartirDe(db: GscDatabase, serieId: Id, mes: string, ctx: Contexto): GscDatabase {
  return cancelarSerieCrm(db, serieId, mes, ctx)
}

// ---------------------------------------------------------------- Oportunidades

export type DadosOportunidade = Omit<Oportunidade, 'id' | 'criadoEm' | 'atualizadoEm' | 'historicoEtapas'>

export function criarOportunidade(db: GscDatabase, dados: DadosOportunidade, ctx: Contexto): { db: GscDatabase; id: Id } {
  const id = novoId('opo')
  const op: Oportunidade = {
    ...dados,
    id,
    criadoEm: ctx.agora,
    atualizadoEm: ctx.agora,
    historicoEtapas: [{ em: ctx.agora, de: null, para: dados.etapa, autorId: ctx.autorId }],
  }
  return { db: { ...db, oportunidades: [...db.oportunidades, op] }, id }
}

export function editarOportunidade(db: GscDatabase, id: Id, mudancas: Partial<DadosOportunidade>, ctx: Contexto): GscDatabase {
  return substituir(db, 'oportunidades', id, (o) => {
    const historicoEtapas =
      mudancas.etapa && mudancas.etapa !== o.etapa
        ? [...o.historicoEtapas, { em: ctx.agora, de: o.etapa, para: mudancas.etapa, autorId: ctx.autorId }]
        : o.historicoEtapas
    return { ...o, ...mudancas, id: o.id, clienteId: o.clienteId, historicoEtapas, atualizadoEm: ctx.agora }
  })
}

/** Mover no funil não altera dados financeiros nem cria cliente novo. */
export function moverOportunidade(db: GscDatabase, id: Id, etapa: EtapaFunil, ctx: Contexto, motivoPerda?: string | null): GscDatabase {
  return editarOportunidade(db, id, etapa === 'perdido' ? { etapa, motivoPerda: motivoPerda ?? null } : { etapa }, ctx)
}

// ---------------------------------------------------------------- Modelos de tarefa

export function aplicarModelo(
  db: GscDatabase,
  params: { modeloId: Id; clienteId: Id; itens: ItemPrevisto[] },
  ctx: Contexto,
): { db: GscDatabase; tarefaIds: Id[] } {
  const aplicacaoId = novoId('apm')
  const tarefas = params.itens
    .filter((i) => i.incluir)
    .map((i) =>
      novaTarefa(
        {
          titulo: i.titulo,
          descricao: i.descricao,
          clienteId: params.clienteId,
          responsavelId: i.responsavelId,
          tipo: i.tipo,
          prazo: { tipo: 'data', data: i.prazo },
          prioridade: i.prioridade,
          vinculo: null,
          aplicacaoModeloId: aplicacaoId,
        },
        ctx,
      ),
    )
  const aplicacao: AplicacaoModelo = {
    id: aplicacaoId,
    criadoEm: ctx.agora,
    atualizadoEm: ctx.agora,
    modeloId: params.modeloId,
    clienteId: params.clienteId,
    aplicadoEm: ctx.agora,
    aplicadoPorId: ctx.autorId,
    tarefaIds: tarefas.map((t) => t.id),
  }
  return {
    db: { ...db, tarefas: [...db.tarefas, ...tarefas], aplicacoesModelo: [...db.aplicacoesModelo, aplicacao] },
    tarefaIds: aplicacao.tarefaIds,
  }
}

// ---------------------------------------------------------------- Configuração

export function definirUsuarioAtual(db: GscDatabase, responsavelId: Id): GscDatabase {
  return { ...db, config: { ...db.config, usuarioAtualId: responsavelId } }
}
