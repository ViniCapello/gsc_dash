import type { CanalInteracao, Evento, GscDatabase, Id, Instant, Interacao, LocalDate, Tarefa } from '../domain/types'
import { dataLocalDe, epochMs } from '../domain/dates'
import { vencimentoDoPrazo } from './tarefas'

/**
 * A linha do tempo distingue três naturezas:
 * - contato: conversa ou reunião que efetivamente aconteceu;
 * - planejado: tarefa ou reunião futura/agendada (não prova que houve contato);
 * - nota: nota interna (não é contato com o cliente).
 */
export type ClasseLinha = 'contato' | 'planejado' | 'nota'

export type ItemLinhaTempo =
  | { origem: 'interacao'; id: Id; clienteId: Id; classe: ClasseLinha; em: Instant; registro: Interacao }
  | { origem: 'evento'; id: Id; clienteId: Id; classe: ClasseLinha; em: Instant; registro: Evento; cancelado: boolean }
  | { origem: 'tarefa'; id: Id; clienteId: Id; classe: ClasseLinha; em: Instant; registro: Tarefa; cancelado: boolean }

export interface FiltroLinhaTempo {
  /** Clientes cujo histórico entra. Família consolidada só quando o filtro lista todos os integrantes. */
  clienteIds: readonly Id[]
  de?: LocalDate | null
  ate?: LocalDate | null
  canal?: CanalInteracao | null
  classe?: ClasseLinha | null
  responsavelId?: Id | null
  busca?: string | null
  incluirTarefas?: boolean
}

function normalizar(t: string): string {
  return t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
}

export function montarLinhaTempo(db: GscDatabase, filtro: FiltroLinhaTempo): ItemLinhaTempo[] {
  const clientes = new Set(filtro.clienteIds)
  const itens: ItemLinhaTempo[] = []

  for (const i of db.interacoes) {
    if (!clientes.has(i.clienteId)) continue
    itens.push({ origem: 'interacao', id: i.id, clienteId: i.clienteId, classe: i.tipo === 'nota_interna' ? 'nota' : 'contato', em: i.ocorridoEm, registro: i })
  }
  for (const e of db.eventos) {
    if (!e.clienteId || !clientes.has(e.clienteId)) continue
    // Reunião realizada que já tem resumo registrado aparece pela interação, sem repetir.
    if (e.status === 'realizada' && e.interacaoId && db.interacoes.some((i) => i.id === e.interacaoId)) continue
    const classe: ClasseLinha = e.status === 'realizada' ? 'contato' : 'planejado'
    itens.push({ origem: 'evento', id: e.id, clienteId: e.clienteId, classe, em: e.inicio, registro: e, cancelado: e.status === 'cancelada' || e.status === 'nao_realizada' })
  }
  if (filtro.incluirTarefas !== false) {
    for (const t of db.tarefas) {
      if (!t.clienteId || !clientes.has(t.clienteId)) continue
      const em = t.prazo ? vencimentoDoPrazo(t.prazo) : t.criadoEm
      itens.push({ origem: 'tarefa', id: t.id, clienteId: t.clienteId, classe: 'planejado', em, registro: t, cancelado: t.status === 'cancelada' })
    }
  }

  const busca = filtro.busca ? normalizar(filtro.busca.trim()) : ''
  return itens
    .filter((it) => {
      const data = dataLocalDe(it.em)
      if (filtro.de && data < filtro.de) return false
      if (filtro.ate && data > filtro.ate) return false
      if (filtro.classe && it.classe !== filtro.classe) return false
      if (filtro.canal && !(it.origem === 'interacao' && it.registro.canal === filtro.canal)) return false
      if (filtro.responsavelId) {
        const resp = it.origem === 'interacao' ? it.registro.registradoPorId : it.registro.responsavelId
        if (resp !== filtro.responsavelId) return false
      }
      if (busca) {
        const texto =
          it.origem === 'interacao'
            ? `${it.registro.assunto} ${it.registro.resumo} ${it.registro.decisoes ?? ''} ${it.registro.proximoPasso ?? ''}`
            : it.origem === 'evento'
              ? `${it.registro.titulo} ${it.registro.assunto ?? ''} ${it.registro.observacoes ?? ''}`
              : `${it.registro.titulo} ${it.registro.descricao ?? ''}`
        if (!normalizar(texto).includes(busca)) return false
      }
      return true
    })
    .sort((a, b) => epochMs(b.em) - epochMs(a.em) || (a.id < b.id ? 1 : -1))
}
