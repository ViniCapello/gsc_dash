import type { Evento, GscDatabase, Id, Instant, MonthKey, SerieRecorrente } from '../domain/types'
import { agoraInstante, criarInstante, diaNoMes, epochMs, listarMeses, somarMesesChave } from '../domain/dates'

export interface ContextoAcao {
  agora: Instant
  autorId: Id
}

/** Identificador estável da ocorrência: a série + o mês. Evita duplicar instâncias. */
export function idOcorrencia(serieId: Id, mes: MonthKey): Id {
  return `${serieId}--${mes}`
}

export function somarMinutos(instante: Instant, minutos: number): Instant {
  return agoraInstante(new Date(epochMs(instante) + minutos * 60_000))
}

/**
 * Início e fim da ocorrência de um mês. Se o mês não tem o dia escolhido (29, 30, 31),
 * usa o último dia válido daquele mês; a regra original continua valendo nos meses seguintes.
 */
export function horarioDaOcorrencia(
  serie: Pick<SerieRecorrente, 'diaDoMes' | 'horaInicio' | 'duracaoMinutos'>,
  mes: MonthKey,
): { inicio: Instant; fim: Instant } {
  const inicio = criarInstante(diaNoMes(mes, serie.diaDoMes), serie.horaInicio)
  return { inicio, fim: somarMinutos(inicio, serie.duracaoMinutos) }
}

function novaOcorrencia(serie: SerieRecorrente, mes: MonthKey, ctx: ContextoAcao): Evento {
  const { inicio, fim } = horarioDaOcorrencia(serie, mes)
  return {
    id: idOcorrencia(serie.id, mes),
    criadoEm: ctx.agora,
    atualizadoEm: ctx.agora,
    titulo: serie.titulo,
    tipo: serie.tipo,
    clienteId: serie.clienteId,
    responsavelId: serie.responsavelId,
    participantes: serie.clienteId ? [{ tipo: 'cliente', id: serie.clienteId }] : [],
    inicio,
    fim,
    local: serie.local,
    link: serie.link,
    assunto: serie.assunto,
    observacoes: null,
    status: 'agendada',
    bloqueiaAgenda: true,
    serieId: serie.id,
    ocorrenciaChave: mes,
    excecaoSerie: false,
    interacaoId: null,
    historico: [{ em: ctx.agora, autorId: ctx.autorId, acao: 'criado', de: null, para: inicio }],
  }
}

/**
 * Gera as ocorrências que faltam no período da série. Idempotente: uma ocorrência por
 * (série, mês), conferida pela chave e pelo id, então reabrir ou repetir não duplica.
 */
export function gerarOcorrencias(serie: SerieRecorrente, existentes: readonly Evento[], ctx: ContextoAcao): Evento[] {
  if (serie.status !== 'ativa') return []
  const ja = new Set(existentes.filter((e) => e.serieId === serie.id).map((e) => e.ocorrenciaChave))
  const ids = new Set(existentes.map((e) => e.id))
  const novas: Evento[] = []
  for (const mes of listarMeses(serie.mesInicio, serie.mesFim)) {
    if (ja.has(mes) || ids.has(idOcorrencia(serie.id, mes))) continue
    novas.push(novaOcorrencia(serie, mes, ctx))
  }
  return novas
}

export function criarSerie(db: GscDatabase, serie: SerieRecorrente, ctx: ContextoAcao): GscDatabase {
  return {
    ...db,
    series: [...db.series, serie],
    eventos: [...db.eventos, ...gerarOcorrencias(serie, db.eventos, ctx)],
  }
}

export type MudancasSerie = Partial<
  Pick<SerieRecorrente, 'titulo' | 'diaDoMes' | 'horaInicio' | 'duracaoMinutos' | 'local' | 'link' | 'assunto' | 'responsavelId'>
>

/**
 * "Esta e as próximas": a série original termina no mês anterior e uma nova série assume a
 * nova regra a partir de `mes`. As ocorrências agendadas daquele mês em diante são movidas
 * (mesmo registro, com histórico); realizadas, canceladas e não realizadas ficam intactas.
 */
export function alterarSerieAPartirDe(
  db: GscDatabase,
  serieId: Id,
  mes: MonthKey,
  mudancas: MudancasSerie,
  ctx: ContextoAcao,
  novoId: Id,
): GscDatabase {
  const original = db.series.find((s) => s.id === serieId)
  if (!original) return db
  const divide = mes > original.mesInicio
  const nova: SerieRecorrente = divide
    ? { ...original, ...mudancas, id: novoId, mesInicio: mes, serieAnteriorId: original.id, criadoEm: ctx.agora, atualizadoEm: ctx.agora }
    : { ...original, ...mudancas, atualizadoEm: ctx.agora }
  const series = db.series.map((s) =>
    s.id === original.id ? (divide ? { ...s, mesFim: somarMesesChave(mes, -1), atualizadoEm: ctx.agora } : nova) : s,
  )
  if (divide) series.push(nova)

  const eventos = db.eventos.map((e) => {
    if (e.serieId !== original.id || !e.ocorrenciaChave || e.ocorrenciaChave < mes || e.status !== 'agendada') return e
    const { inicio, fim } = horarioDaOcorrencia(nova, e.ocorrenciaChave)
    const historico = [...e.historico]
    if (inicio !== e.inicio) historico.push({ em: ctx.agora, autorId: ctx.autorId, acao: 'reagendado', de: e.inicio, para: inicio })
    else historico.push({ em: ctx.agora, autorId: ctx.autorId, acao: 'editado', de: null, para: null })
    return {
      ...e,
      serieId: nova.id,
      titulo: nova.titulo,
      responsavelId: nova.responsavelId,
      local: nova.local,
      link: nova.link,
      assunto: nova.assunto,
      inicio,
      fim,
      excecaoSerie: false,
      atualizadoEm: ctx.agora,
      historico,
    }
  })
  const resultado = { ...db, series, eventos }
  // Meses em que a série original já tem ocorrência que não foi movida (realizada, cancelada
  // ou não realizada): a nova regra não cria outra reunião nesses meses.
  const ocupados = new Set(
    eventos
      .filter((e) => e.serieId === original.id && e.ocorrenciaChave !== null && e.ocorrenciaChave >= mes)
      .map((e) => e.ocorrenciaChave),
  )
  const novas = gerarOcorrencias(nova, resultado.eventos, ctx).filter((e) => !ocupados.has(e.ocorrenciaChave))
  return { ...resultado, eventos: [...resultado.eventos, ...novas] }
}

/**
 * Cancela a série a partir de `mes`: as ocorrências agendadas daquele mês em diante passam a
 * 'cancelada' (com histórico); as anteriores e as já realizadas são preservadas.
 */
export function cancelarSerieAPartirDe(db: GscDatabase, serieId: Id, mes: MonthKey, ctx: ContextoAcao): GscDatabase {
  const serie = db.series.find((s) => s.id === serieId)
  if (!serie) return db
  const series = db.series.map((s) =>
    s.id === serieId
      ? { ...s, mesFim: somarMesesChave(mes, -1), status: mes <= s.mesInicio ? ('encerrada' as const) : s.status, atualizadoEm: ctx.agora }
      : s,
  )
  const eventos = db.eventos.map((e) =>
    e.serieId === serieId && e.ocorrenciaChave && e.ocorrenciaChave >= mes && e.status === 'agendada'
      ? {
          ...e,
          status: 'cancelada' as const,
          atualizadoEm: ctx.agora,
          historico: [...e.historico, { em: ctx.agora, autorId: ctx.autorId, acao: 'status' as const, de: 'agendada', para: 'cancelada' }],
        }
      : e,
  )
  return { ...db, series, eventos }
}
