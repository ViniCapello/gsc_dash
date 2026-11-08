import type { AplicacaoModelo, GscDatabase, Id, Instant, LocalDate, ModeloTarefa, Prioridade, TipoTarefa } from '../domain/types'
import { epochMs, somarDias } from '../domain/dates'

export interface ItemPrevisto {
  titulo: string
  tipo: TipoTarefa
  descricao: string | null
  prioridade: Prioridade
  prazo: LocalDate
  responsavelId: Id
  incluir: boolean
}

/** Prévia editável: prazos a partir de hoje e responsável sugerido; o consultor revisa antes de aplicar. */
export function previsualizarModelo(modelo: ModeloTarefa, hoje: LocalDate, responsavelId: Id): ItemPrevisto[] {
  return modelo.itens.map((item) => ({
    titulo: item.titulo,
    tipo: item.tipo,
    descricao: item.descricao,
    prioridade: item.prioridade,
    prazo: somarDias(hoje, item.prazoDias),
    responsavelId,
    incluir: true,
  }))
}

/**
 * Aplicações recentes do mesmo modelo ao mesmo cliente: usadas para avisar e evitar
 * duplicação acidental (por exemplo, clicar duas vezes em "Aplicar modelo").
 */
export function aplicacoesRecentes(
  db: GscDatabase,
  modeloId: Id,
  clienteId: Id,
  agora: Instant,
  dias = 30,
): AplicacaoModelo[] {
  const limite = epochMs(agora) - dias * 86_400_000
  return db.aplicacoesModelo.filter(
    (a) => a.modeloId === modeloId && a.clienteId === clienteId && epochMs(a.aplicadoEm) >= limite,
  )
}

/** Títulos que já existem como tarefas abertas do cliente (outro sinal de duplicação). */
export function titulosJaAbertos(db: GscDatabase, clienteId: Id): Set<string> {
  return new Set(
    db.tarefas
      .filter((t) => t.clienteId === clienteId && ['pendente', 'em_andamento', 'aguardando_cliente'].includes(t.status))
      .map((t) => t.titulo.trim().toLowerCase()),
  )
}
