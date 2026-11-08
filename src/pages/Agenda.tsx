import { useMemo, useState } from 'react'
import { diaNoMes, inicioDaSemana, mesDe, somarDias, somarMesesChave, ultimoDiaDoMes, type Id, type LocalDate, type Tarefa } from '../domain'
import { agruparPorData, itensDaAgenda, mapaConflitos, type ItemAgenda } from '../crm'
import { useAgora, useDb } from '../store'
import { CabecalhoPagina, Campo, Etiqueta, Vazio } from '../ui/componentes'
import { clientesAtivosNaLista, nomeCliente, nomeResponsavel, useMapas } from '../ui/consultas'
import { formatarData, formatarDiaSemana, formatarHora, formatarMesLongo } from '../ui/formato'
import { FormEvento } from '../ui/formularios/FormEvento'
import { FormSerie } from '../ui/formularios/FormSerie'
import { FormTarefa } from '../ui/formularios/FormTarefa'
import { DetalheEvento } from '../ui/blocos/DetalheEvento'
import { TIPOS_EVENTO } from '../ui/rotulos'
import { definirParametro, definirParametros, useRota } from '../ui/rotas'

type Visao = 'dia' | 'semana' | 'mes' | 'lista'
const DIAS_SEMANA = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb']

export default function Agenda() {
  const db = useDb()
  const agora = useAgora()
  const mapas = useMapas()
  const rota = useRota()
  const hoje = agora.slice(0, 10)
  const visao = (rota.params.get('visao') ?? 'semana') as Visao
  const data = rota.params.get('data') ?? hoje
  const resp = rota.params.get('resp') ?? 'equipe'
  const cliente = rota.params.get('cliente') ?? ''
  const cancelados = rota.params.get('cancelados') === '1'
  const definir = (k: string, v: string | null) => definirParametro(rota, k, v)
  const [eventoAberto, setEventoAberto] = useState<Id | null>(null)
  const [tarefaAberta, setTarefaAberta] = useState<Tarefa | null>(null)
  const [novoEm, setNovoEm] = useState<LocalDate | null>(null)
  const [novaSerie, setNovaSerie] = useState(false)

  const { de, ate } = useMemo(() => {
    if (visao === 'dia') return { de: data, ate: data }
    if (visao === 'semana') {
      const ini = inicioDaSemana(data)
      return { de: ini, ate: somarDias(ini, 6) }
    }
    if (visao === 'mes') {
      const mes = mesDe(data)
      const ini = inicioDaSemana(diaNoMes(mes, 1))
      const fimMes = diaNoMes(mes, ultimoDiaDoMes(mes))
      return { de: ini, ate: somarDias(inicioDaSemana(fimMes), 6) }
    }
    return { de: data, ate: somarDias(data, 30) }
  }, [visao, data])

  const responsavelId = resp === 'equipe' ? null : resp === 'meu' ? db.config.usuarioAtualId : resp
  const itens = useMemo(
    () => itensDaAgenda(db, de, ate, { responsavelId, clienteId: cliente || null, incluirCancelados: cancelados }),
    [db, de, ate, responsavelId, cliente, cancelados],
  )
  const porData = useMemo(() => agruparPorData(itens), [itens])
  const conflitos = useMemo(() => mapaConflitos(db), [db])

  function mover(direcao: -1 | 1) {
    const nova =
      visao === 'dia' ? somarDias(data, direcao) : visao === 'semana' ? somarDias(data, 7 * direcao) : visao === 'mes' ? diaNoMes(somarMesesChave(mesDe(data), direcao), 1) : somarDias(data, 30 * direcao)
    definir('data', nova)
  }

  const tituloPeriodo =
    visao === 'mes' ? formatarMesLongo(mesDe(data)) : visao === 'dia' ? `${formatarDiaSemana(data)}, ${formatarData(data)}` : `${formatarData(de)} a ${formatarData(ate)}`

  function renderizarItem(item: ItemAgenda, compacto = false) {
    if (item.tipo === 'evento') {
      const e = item.evento
      const conflito = conflitos.has(e.id)
      const classe = e.status !== 'agendada' ? e.status : e.tipo === 'reuniao' ? '' : e.tipo === 'bloqueio' ? 'bloqueio' : 'interno'
      const textoTitulo = compacto ? e.titulo : `${e.titulo}${e.clienteId ? ` · ${nomeCliente(mapas.clientes.get(e.clienteId))}` : ''}`
      return (
        <button
          key={`evento-${e.id}`}
          type="button"
          className={`evt ${classe}`}
          onClick={() => setEventoAberto(e.id)}
          title={`${e.titulo}${conflito ? ' (sobreposição de horário)' : ''}`}
        >
          <span className="evt-topo">
            <span className="evt-ponto" aria-hidden="true" />
            <span className="evt-hora num">
              {formatarHora(e.inicio)}
              {conflito ? ' ⚠' : ''}
            </span>
          </span>
          <span className="evt-titulo">{textoTitulo}</span>
        </button>
      )
    }
    const t = item.tarefa
    const rotuloHora = item.comHorario && t.prazo?.tipo === 'instante' ? formatarHora(t.prazo.instante) : 'Prazo'
    return (
      <button key={`tarefa-${t.id}`} type="button" className="evt tarefa" onClick={() => setTarefaAberta(t)} title="Tarefa com prazo (não ocupa horário)">
        <span className="evt-topo">
          <span className="evt-ponto tarefa" aria-hidden="true" />
          <span className="evt-hora num">{rotuloHora}</span>
        </span>
        <span className="evt-titulo">{t.titulo}</span>
      </button>
    )
  }

  return (
    <div className="agenda-pagina">
      <CabecalhoPagina
        titulo="Agenda"
        contexto={tituloPeriodo}
        ajuda={
          <>
            <p>
              Agenda interna do aplicativo, horário de Brasília (America/Sao_Paulo). Não há convites, sincronização externa nem alertas em segundo plano nesta
              versão.
            </p>
            <p className="sem-margem">
              Prazos de tarefas aparecem na data correspondente sem ocupar horário; ⚠ indica sobreposição com outro compromisso do mesmo responsável na agenda
              cadastrada.
            </p>
          </>
        }
        acoes={
          <>
            <button type="button" className="botao" onClick={() => setNovaSerie(true)}>
              Série mensal de revisões
            </button>
            <button type="button" className="botao primario" onClick={() => setNovoEm(visao === 'dia' ? data : hoje)}>
              Agendar compromisso
            </button>
          </>
        }
      />
      <div className="filtros agenda-filtros">
        <div className="grupo-botoes" role="group" aria-label="Visualização">
          {(['dia', 'semana', 'mes', 'lista'] as Visao[]).map((v) => (
            <button key={v} type="button" className="botao" aria-pressed={visao === v} onClick={() => definir('visao', v === 'semana' ? null : v)}>
              {v === 'dia' ? 'Dia' : v === 'semana' ? 'Semana' : v === 'mes' ? 'Mês' : 'Lista (30 dias)'}
            </button>
          ))}
        </div>
        <div className="grupo-botoes" role="group" aria-label="Período">
          <button type="button" className="botao" onClick={() => mover(-1)} aria-label="Período anterior">
            ‹
          </button>
          <button type="button" className="botao" onClick={() => definir('data', null)}>
            Hoje
          </button>
          <button type="button" className="botao" onClick={() => mover(1)} aria-label="Próximo período">
            ›
          </button>
        </div>
        <Campo rotulo="Responsável">
          <select value={resp} onChange={(e) => definir('resp', e.target.value === 'equipe' ? null : e.target.value)}>
            <option value="equipe">Equipe</option>
            <option value="meu">Minha agenda</option>
            {db.responsaveis.map((r) => (
              <option key={r.id} value={r.id}>
                {r.nome}
              </option>
            ))}
          </select>
        </Campo>
        <Campo rotulo="Cliente">
          <select value={cliente} onChange={(e) => definir('cliente', e.target.value || null)}>
            <option value="">Todos</option>
            {clientesAtivosNaLista(db).map((c) => (
              <option key={c.id} value={c.id}>
                {c.nome}
              </option>
            ))}
          </select>
        </Campo>
        <label className="campo-check">
          <input type="checkbox" checked={cancelados} onChange={(e) => definir('cancelados', e.target.checked ? '1' : null)} />
          Mostrar cancelados e não realizados
        </label>
      </div>
      <div className="agenda-cabecalho-periodo">
        <h2 className="sem-margem">{tituloPeriodo}</h2>
        <div className="agenda-legenda mini suave" aria-label="Legenda da agenda">
          <span className="agenda-legenda-item">
            <span className="evt-ponto" aria-hidden="true" />
            compromissos
          </span>
          <span className="agenda-legenda-item">
            <span className="evt-ponto tarefa" aria-hidden="true" />
            prazos de tarefa
          </span>
          <span className="agenda-legenda-item">
            <span aria-hidden="true">⚠</span>
            sobreposição de horário
          </span>
        </div>
      </div>

      {visao === 'mes' && (
        <div className="calendario" role="grid" aria-label={tituloPeriodo}>
          {DIAS_SEMANA.map((d) => (
            <div key={d} className="cab" role="columnheader">
              {d}
            </div>
          ))}
          {Array.from({ length: Math.round((Date.parse(`${ate}T12:00:00Z`) - Date.parse(`${de}T12:00:00Z`)) / 86_400_000) + 1 }, (_, i) => somarDias(de, i)).map((dia) => {
            const doDia = porData.get(dia) ?? []
            return (
              <div key={dia} className={`dia ${mesDe(dia) !== mesDe(data) ? 'fora' : ''} ${dia === hoje ? 'hoje' : ''}`} role="gridcell">
                <div className="dia-cabecalho">
                  <button
                    type="button"
                    className="botao fantasma mini num-dia"
                    onClick={() => definirParametros(rota, { visao: 'dia', data: dia })}
                    aria-label={`Abrir ${formatarData(dia)}`}
                  >
                    {Number(dia.slice(8))}
                  </button>
                </div>
                {doDia.slice(0, 4).map((it) => renderizarItem(it, true))}
                {doDia.length > 4 && <span className="mini suave">+{doDia.length - 4}</span>}
              </div>
            )
          })}
        </div>
      )}

      {visao === 'semana' && (
        <div className="agenda-semana">
          {Array.from({ length: 7 }, (_, i) => somarDias(de, i)).map((dia) => (
            <section key={dia} className={`coluna-dia ${dia === hoje ? 'hoje' : ''}`} aria-label={formatarData(dia)}>
              <div className="linha-entre coluna-dia-cabecalho">
                <span className="forte pequeno num">
                  {formatarDiaSemana(dia)} {formatarData(dia).slice(0, 5)}
                </span>
                <button type="button" className="botao mini fantasma" onClick={() => setNovoEm(dia)} aria-label={`Agendar em ${formatarData(dia)}`}>
                  +
                </button>
              </div>
              {(porData.get(dia) ?? []).map((it) => renderizarItem(it))}
            </section>
          ))}
        </div>
      )}

      {(visao === 'dia' || visao === 'lista') &&
        (itens.length === 0 ? (
          <Vazio titulo="Nada agendado neste período." acao={<button type="button" className="botao" onClick={() => setNovoEm(data)}>Agendar compromisso</button>} />
        ) : (
          [...porData.entries()].map(([dia, lista]) => (
            <section key={dia} className="mt-pequeno">
              {visao === 'lista' && (
                <h3 className="pequeno forte">
                  {formatarDiaSemana(dia)}, {formatarData(dia)}
                </h3>
              )}
              <div className="agenda-dia">
                {lista.map((it) => {
                  if (it.tipo === 'evento') {
                    const temConflito = conflitos.has(it.evento.id)
                    const textoStatus =
                      it.evento.status === 'realizada'
                        ? 'Realizada'
                        : it.evento.status === 'cancelada'
                          ? 'Cancelada'
                          : 'Não realizada'
                    return (
                      <div key={it.id} className="item-agenda">
                        <span className="num pequeno">
                          {formatarHora(it.evento.inicio)}–{formatarHora(it.evento.fim)}
                        </span>
                        <span>
                          <button type="button" className="botao fantasma mini forte" onClick={() => setEventoAberto(it.evento.id)}>
                            {it.evento.titulo}
                          </button>
                          <span className="mini suave">
                            {' '}
                            {TIPOS_EVENTO[it.evento.tipo]}
                            {it.evento.clienteId ? `, ${nomeCliente(mapas.clientes.get(it.evento.clienteId))}` : ''};{' '}
                            {nomeResponsavel(mapas, it.evento.responsavelId)}
                          </span>
                          {temConflito && (
                            <div>
                              <Etiqueta tom="alerta">Sobreposição de horário</Etiqueta>
                            </div>
                          )}
                        </span>
                        <span>
                          {it.evento.status !== 'agendada' &&
                            (temConflito ? <span className="mini suave">{textoStatus}</span> : <Etiqueta tom="contorno">{textoStatus}</Etiqueta>)}
                        </span>
                      </div>
                    )
                  }
                  return (
                    <div key={it.id} className="item-agenda">
                      <span className="num pequeno">
                        {it.comHorario && it.tarefa.prazo?.tipo === 'instante' ? formatarHora(it.tarefa.prazo.instante) : 'Fim do dia'}
                      </span>
                      <span>
                        <Etiqueta tom="alerta">Tarefa</Etiqueta>{' '}
                        <button type="button" className="botao fantasma mini" onClick={() => setTarefaAberta(it.tarefa)}>
                          {it.tarefa.titulo}
                        </button>
                        <span className="mini suave"> {nomeResponsavel(mapas, it.tarefa.responsavelId)}</span>
                      </span>
                      <span />
                    </div>
                  )
                })}
              </div>
            </section>
          ))
        ))}

      <DetalheEvento eventoId={eventoAberto} aoFechar={() => setEventoAberto(null)} />
      <FormTarefa aberto={tarefaAberta !== null} aoFechar={() => setTarefaAberta(null)} tarefa={tarefaAberta} />
      <FormEvento aberto={novoEm !== null} aoFechar={() => setNovoEm(null)} dataInicial={novoEm} clienteId={cliente || null} />
      <FormSerie aberto={novaSerie} aoFechar={() => setNovaSerie(false)} clienteId={cliente || null} />
    </div>
  )
}
