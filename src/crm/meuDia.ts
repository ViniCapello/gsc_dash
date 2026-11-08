import type { Cliente, Evento, GscDatabase, Id, Instant, Tarefa } from '../domain/types'
import { dataLocalDe, epochMs, somarDias } from '../domain/dates'
import { situacaoContato, type SituacaoContato } from './relacionamento'
import { dataDoPrazo, ordenarPorPrazo, tarefaAberta, tarefaVenceHoje, tarefaVencida } from './tarefas'

export interface ResumoMeuDia {
  vencidas: Tarefa[]
  hoje: Tarefa[]
  reunioesProximas: Evento[]
  retornos: Tarefa[]
  semContato: { cliente: Cliente; situacao: SituacaoContato }[]
}

/**
 * "Meu dia": tarefas de hoje, vencidas, reuniões dos próximos dias, retornos programados e
 * clientes sem contato conforme a periodicidade. `responsavelId` null = visão da equipe.
 */
export function resumoMeuDia(db: GscDatabase, agora: Instant, responsavelId: Id | null, diasReunioes = 7): ResumoMeuDia {
  const doResp = <T extends { responsavelId: Id }>(x: T) => !responsavelId || x.responsavelId === responsavelId
  const abertas = db.tarefas.filter((t) => tarefaAberta(t) && doResp(t))
  const hojeLocal = dataLocalDe(agora)
  const limiteRetorno = somarDias(hojeLocal, 7)
  const limiteReunioes = epochMs(agora) + diasReunioes * 86_400_000

  const vencidas = ordenarPorPrazo(abertas.filter((t) => tarefaVencida(t, agora)))
  const hoje = ordenarPorPrazo(abertas.filter((t) => tarefaVenceHoje(t, agora)))
  const retornos = ordenarPorPrazo(
    abertas.filter(
      (t) => t.tipo === 'retornar_contato' && t.prazo && !tarefaVencida(t, agora) && dataDoPrazo(t.prazo) <= limiteRetorno,
    ),
  )
  const reunioesProximas = db.eventos
    .filter((e) => e.status === 'agendada' && doResp(e) && epochMs(e.inicio) > epochMs(agora) && epochMs(e.inicio) <= limiteReunioes)
    .sort((a, b) => epochMs(a.inicio) - epochMs(b.inicio))

  const semContato = db.clientes
    .filter((c) => !c.arquivado && c.status !== 'inativo' && doResp(c))
    .map((cliente) => ({ cliente, situacao: situacaoContato(db, cliente, agora) }))
    .filter(({ situacao }) => situacao.estado === 'atrasado' || situacao.estado === 'sem_contato_registrado')
    .sort((a, b) => (b.situacao.diasAtraso ?? Infinity) - (a.situacao.diasAtraso ?? Infinity))

  return { vencidas, hoje, reunioesProximas, retornos, semContato }
}
