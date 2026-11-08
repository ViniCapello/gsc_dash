import type { Instant, LocalDate, PrazoTarefa, Prioridade, StatusTarefa, Tarefa } from '../domain/types'
import { dataLocalDe, epochMs, fimDoDiaLocal } from '../domain/dates'

/** Status que mantêm a tarefa aberta. "Aguardando cliente" continua aberta e pode vencer. */
export const STATUS_ABERTOS: readonly StatusTarefa[] = ['pendente', 'em_andamento', 'aguardando_cliente']

export function tarefaAberta(t: Pick<Tarefa, 'status'>): boolean {
  return STATUS_ABERTOS.includes(t.status)
}

/**
 * Instante em que o prazo vence.
 * - Prazo só com data: vence ao fim do dia local (America/Sao_Paulo).
 * - Prazo com horário: vence no instante definido.
 */
export function vencimentoDoPrazo(prazo: PrazoTarefa): Instant {
  return prazo.tipo === 'data' ? fimDoDiaLocal(prazo.data) : prazo.instante
}

/** Data local do prazo (para agrupar por dia na agenda e em "Meu dia"). */
export function dataDoPrazo(prazo: PrazoTarefa): LocalDate {
  return prazo.tipo === 'data' ? prazo.data : dataLocalDe(prazo.instante)
}

export function tarefaVencida(t: Tarefa, agora: Instant): boolean {
  if (!tarefaAberta(t) || !t.prazo) return false
  return epochMs(vencimentoDoPrazo(t.prazo)) < epochMs(agora)
}

/** Aberta, com prazo no dia local de hoje e ainda não vencida. */
export function tarefaVenceHoje(t: Tarefa, agora: Instant): boolean {
  if (!tarefaAberta(t) || !t.prazo) return false
  return dataDoPrazo(t.prazo) === dataLocalDe(agora) && !tarefaVencida(t, agora)
}

const PESO_PRIORIDADE: Record<Prioridade, number> = { alta: 0, media: 1, baixa: 2 }

/**
 * Ordem estável por prazo: vencimento mais próximo primeiro (as vencidas vêm antes por terem
 * vencimento menor); empate por prioridade, depois data de criação e, por fim, id.
 * Tarefas sem prazo vão para o fim.
 */
export function compararTarefasPorPrazo(a: Tarefa, b: Tarefa): number {
  if (a.prazo && !b.prazo) return -1
  if (!a.prazo && b.prazo) return 1
  if (a.prazo && b.prazo) {
    const d = epochMs(vencimentoDoPrazo(a.prazo)) - epochMs(vencimentoDoPrazo(b.prazo))
    if (d !== 0) return d
  }
  const p = PESO_PRIORIDADE[a.prioridade] - PESO_PRIORIDADE[b.prioridade]
  if (p !== 0) return p
  const c = epochMs(a.criadoEm) - epochMs(b.criadoEm)
  if (c !== 0) return c
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0
}

export function ordenarPorPrazo(tarefas: readonly Tarefa[]): Tarefa[] {
  return [...tarefas].sort(compararTarefasPorPrazo)
}
