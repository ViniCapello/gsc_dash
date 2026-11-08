import type { Cliente, Evento, GscDatabase, Id, Instant, Interacao, Tarefa } from '../domain/types'
import { dataLocalDe, diferencaDias, epochMs } from '../domain/dates'
import { ordenarPorPrazo, tarefaAberta, tarefaVencida } from './tarefas'

export interface UltimoContato {
  /** Data/hora em que o contato efetivamente ocorreu; null quando não há registro. */
  em: Instant | null
  origem: { tipo: 'interacao'; registro: Interacao } | { tipo: 'reuniao'; registro: Evento } | null
}

/**
 * Último contato = interação efetivamente realizada mais recente.
 * Conta: interações do tipo 'contato' (pela data em que OCORRERAM, não pela data de registro)
 * e reuniões com status 'realizada'. Não conta: notas internas, tarefas (inclusive "retornar
 * contato"), reuniões futuras, canceladas ou não realizadas.
 */
export function ultimoContato(db: GscDatabase, clienteId: Id, agora: Instant): UltimoContato {
  const limite = epochMs(agora)
  let melhor: UltimoContato = { em: null, origem: null }
  let melhorT = -Infinity
  for (const i of db.interacoes) {
    if (i.clienteId !== clienteId || i.tipo !== 'contato') continue
    const t = epochMs(i.ocorridoEm)
    if (t > limite) continue
    if (t > melhorT) {
      melhorT = t
      melhor = { em: i.ocorridoEm, origem: { tipo: 'interacao', registro: i } }
    }
  }
  for (const e of db.eventos) {
    if (e.clienteId !== clienteId || e.tipo !== 'reuniao' || e.status !== 'realizada') continue
    const t = epochMs(e.inicio)
    if (t > limite) continue
    // Empate: prefere a interação (ela carrega o resumo da conversa).
    if (t > melhorT) {
      melhorT = t
      melhor = { em: e.inicio, origem: { tipo: 'reuniao', registro: e } }
    }
  }
  return melhor
}

export interface ProximaAcao {
  /** Tarefa aberta com prazo mais próximo (inclui vencidas). */
  tarefa: Tarefa | null
  vencida: boolean
  /** Tarefas abertas sem prazo: ficam numa lista de pendências sem data. */
  semData: Tarefa[]
}

export function tarefasAbertasDoCliente(db: GscDatabase, clienteId: Id): Tarefa[] {
  return db.tarefas.filter((t) => t.clienteId === clienteId && tarefaAberta(t))
}

export function proximaAcao(db: GscDatabase, clienteId: Id, agora: Instant): ProximaAcao {
  const abertas = tarefasAbertasDoCliente(db, clienteId)
  const comPrazo = ordenarPorPrazo(abertas.filter((t) => t.prazo !== null))
  const semData = ordenarPorPrazo(abertas.filter((t) => t.prazo === null))
  const tarefa = comPrazo[0] ?? null
  return { tarefa, vencida: tarefa ? tarefaVencida(tarefa, agora) : false, semData }
}

/** Próxima reunião: somente reuniões futuras com status 'agendada'. Tarefas e eventos cancelados não entram. */
export function proximaReuniao(db: GscDatabase, clienteId: Id, agora: Instant): Evento | null {
  const limite = epochMs(agora)
  let melhor: Evento | null = null
  for (const e of db.eventos) {
    if (e.clienteId !== clienteId || e.tipo !== 'reuniao' || e.status !== 'agendada') continue
    const t = epochMs(e.inicio)
    if (t <= limite) continue
    if (!melhor || t < epochMs(melhor.inicio) || (t === epochMs(melhor.inicio) && e.id < melhor.id)) melhor = e
  }
  return melhor
}

export type EstadoContato = 'sem_contato_registrado' | 'em_dia' | 'atrasado' | 'sem_periodicidade'

export interface SituacaoContato {
  estado: EstadoContato
  ultimo: UltimoContato
  periodicidadeDias: number | null
  diasDesdeContato: number | null
  diasAtraso: number | null
}

/**
 * Situação do acompanhamento conforme a periodicidade definida para o cliente
 * (ou o padrão da configuração). Sem histórico: "Sem contato registrado", sem data inventada.
 */
export function situacaoContato(db: GscDatabase, cliente: Cliente, agora: Instant): SituacaoContato {
  const ultimo = ultimoContato(db, cliente.id, agora)
  const periodicidade = cliente.periodicidadeContatoDias ?? db.config.periodicidadePadraoDias ?? null
  if (!ultimo.em) {
    return { estado: 'sem_contato_registrado', ultimo, periodicidadeDias: periodicidade, diasDesdeContato: null, diasAtraso: null }
  }
  const dias = diferencaDias(dataLocalDe(ultimo.em), dataLocalDe(agora))
  if (!periodicidade || periodicidade <= 0) {
    return { estado: 'sem_periodicidade', ultimo, periodicidadeDias: null, diasDesdeContato: dias, diasAtraso: null }
  }
  const atraso = dias - periodicidade
  return {
    estado: atraso > 0 ? 'atrasado' : 'em_dia',
    ultimo,
    periodicidadeDias: periodicidade,
    diasDesdeContato: dias,
    diasAtraso: atraso > 0 ? atraso : null,
  }
}

export interface ResumoRelacionamento {
  contato: SituacaoContato
  proximaAcao: ProximaAcao
  proximaReuniao: Evento | null
}

export function resumoRelacionamento(db: GscDatabase, cliente: Cliente, agora: Instant): ResumoRelacionamento {
  return {
    contato: situacaoContato(db, cliente, agora),
    proximaAcao: proximaAcao(db, cliente.id, agora),
    proximaReuniao: proximaReuniao(db, cliente.id, agora),
  }
}
