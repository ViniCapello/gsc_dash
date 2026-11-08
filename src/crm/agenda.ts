import type { Evento, GscDatabase, Id, Instant, LocalDate, Tarefa } from '../domain/types'
import { dataLocalDe, epochMs } from '../domain/dates'
import { dataDoPrazo, tarefaAberta } from './tarefas'

/** Um evento ocupa o horário quando está agendado e marcado como bloqueante. */
export function eventoBloqueia(e: Pick<Evento, 'status' | 'bloqueiaAgenda'>): boolean {
  return e.status === 'agendada' && e.bloqueiaAgenda
}

export function validarIntervalo(inicio: Instant, fim: Instant): string | null {
  if (Number.isNaN(epochMs(inicio)) || Number.isNaN(epochMs(fim))) return 'Informe início e fim válidos.'
  if (epochMs(fim) <= epochMs(inicio)) return 'O fim precisa ser depois do início.'
  return null
}

export interface IntervaloResponsavel {
  id?: Id
  responsavelId: Id
  inicio: Instant
  fim: Instant
  bloqueiaAgenda?: boolean
}

/**
 * Eventos do mesmo responsável que se sobrepõem ao intervalo, considerando apenas a agenda
 * cadastrada no aplicativo (agendas externas não são consultadas).
 */
export function sobreposicoes(db: GscDatabase, alvo: IntervaloResponsavel): Evento[] {
  if (alvo.bloqueiaAgenda === false) return []
  const ini = epochMs(alvo.inicio)
  const fim = epochMs(alvo.fim)
  return db.eventos.filter(
    (e) =>
      e.id !== alvo.id &&
      e.responsavelId === alvo.responsavelId &&
      eventoBloqueia(e) &&
      epochMs(e.inicio) < fim &&
      ini < epochMs(e.fim),
  )
}

/** Mapa evento → ids dos eventos que conflitam com ele (para sinalizar na agenda). */
export function mapaConflitos(db: GscDatabase): Map<Id, Id[]> {
  const mapa = new Map<Id, Id[]>()
  const ativos = db.eventos.filter(eventoBloqueia).sort((a, b) => epochMs(a.inicio) - epochMs(b.inicio))
  for (let i = 0; i < ativos.length; i++) {
    const a = ativos[i]
    for (let j = i + 1; j < ativos.length; j++) {
      const b = ativos[j]
      if (epochMs(b.inicio) >= epochMs(a.fim)) break
      if (a.responsavelId !== b.responsavelId) continue
      mapa.set(a.id, [...(mapa.get(a.id) ?? []), b.id])
      mapa.set(b.id, [...(mapa.get(b.id) ?? []), a.id])
    }
  }
  return mapa
}

export type ItemAgenda =
  | { tipo: 'evento'; id: Id; data: LocalDate; ordem: number; evento: Evento }
  | { tipo: 'tarefa'; id: Id; data: LocalDate; ordem: number; tarefa: Tarefa; comHorario: boolean }

export interface FiltroAgenda {
  responsavelId?: Id | null
  clienteId?: Id | null
  incluirCancelados?: boolean
  incluirConcluidas?: boolean
}

/**
 * Itens da agenda num intervalo de datas locais (inclusivo). Tarefas aparecem como itens
 * distintos, na data do prazo, sem virar compromisso com duração.
 */
export function itensDaAgenda(db: GscDatabase, de: LocalDate, ate: LocalDate, filtro: FiltroAgenda = {}): ItemAgenda[] {
  const itens: ItemAgenda[] = []
  for (const e of db.eventos) {
    if (filtro.responsavelId && e.responsavelId !== filtro.responsavelId) continue
    if (filtro.clienteId && e.clienteId !== filtro.clienteId) continue
    if (!filtro.incluirCancelados && (e.status === 'cancelada' || e.status === 'nao_realizada')) continue
    const data = dataLocalDe(e.inicio)
    if (data < de || data > ate) continue
    itens.push({ tipo: 'evento', id: e.id, data, ordem: epochMs(e.inicio), evento: e })
  }
  for (const t of db.tarefas) {
    if (!t.prazo) continue
    if (filtro.responsavelId && t.responsavelId !== filtro.responsavelId) continue
    if (filtro.clienteId && t.clienteId !== filtro.clienteId) continue
    if (!tarefaAberta(t) && !(filtro.incluirConcluidas && t.status === 'concluida')) continue
    const data = dataDoPrazo(t.prazo)
    if (data < de || data > ate) continue
    const comHorario = t.prazo.tipo === 'instante'
    // Sem horário: ordena depois dos eventos do dia; com horário: pelo instante.
    const ordem = comHorario && t.prazo.tipo === 'instante' ? epochMs(t.prazo.instante) : Number.MAX_SAFE_INTEGER
    itens.push({ tipo: 'tarefa', id: t.id, data, ordem, tarefa: t, comHorario })
  }
  return itens.sort((a, b) => (a.data < b.data ? -1 : a.data > b.data ? 1 : a.ordem - b.ordem || (a.id < b.id ? -1 : 1)))
}

export function agruparPorData(itens: readonly ItemAgenda[]): Map<LocalDate, ItemAgenda[]> {
  const mapa = new Map<LocalDate, ItemAgenda[]>()
  for (const item of itens) mapa.set(item.data, [...(mapa.get(item.data) ?? []), item])
  return mapa
}
