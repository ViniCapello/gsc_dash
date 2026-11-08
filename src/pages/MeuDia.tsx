import { useMemo, useState } from 'react'
import { dataLocalDe, type Id } from '../domain'
import { resumoMeuDia } from '../crm'
import { useAgora, useDb } from '../store'
import { CabecalhoPagina, Cartao, Kpi } from '../ui/componentes'
import { nomeCliente, nomeResponsavel, useMapas } from '../ui/consultas'
import { formatarData, formatarDataHora, formatarHora, formatarMesLongo, plural } from '../ui/formato'
import { FormInteracao } from '../ui/formularios/FormInteracao'
import { DetalheEvento } from '../ui/blocos/DetalheEvento'
import { TabelaTarefas } from '../ui/blocos/TabelaTarefas'
import { Link, definirParametro, useRota } from '../ui/rotas'

const LIMITE_ITENS_LISTA = 5

function formatarDiaMesExtenso(dataIso: string): string {
  const dia = Number(dataIso.slice(8, 10))
  const mes = formatarMesLongo(dataIso.slice(0, 7)).split(' de ')[0]
  return `${dia} de ${mes}`
}

export default function MeuDia() {
  const db = useDb()
  const agora = useAgora()
  const mapas = useMapas()
  const rota = useRota()
  const equipe = rota.params.get('equipe') === '1'
  const responsavelId = equipe ? null : db.config.usuarioAtualId
  const dia = useMemo(() => resumoMeuDia(db, agora, responsavelId), [db, agora, responsavelId])
  const [evento, setEvento] = useState<Id | null>(null)
  const [registrar, setRegistrar] = useState<Id | null>(null)

  const hojeLocal = dataLocalDe(agora)
  const nomeEscopo = equipe ? 'Equipe' : nomeResponsavel(mapas, db.config.usuarioAtualId)
  const escopoKpi = equipe ? 'da equipe' : 'suas'

  return (
    <div className="meu-dia">
      <CabecalhoPagina
        titulo="Meu dia"
        contexto={`${nomeEscopo} · ${formatarDiaMesExtenso(hojeLocal)}`}
        ajuda={
          <>
            <p>Lembretes aparecem aqui enquanto o painel está aberto; não há alertas em segundo plano nem envio de mensagens.</p>
            <p>
              Prazos só com data vencem ao fim do dia; com horário, no instante marcado. “Aguardando cliente” também vence. Retornos programados reúnem
              tarefas de retornar contato nos próximos 7 dias.
            </p>
            <p className="sem-margem">Último contato = interação realizada. Notas internas, tarefas e eventos futuros não contam.</p>
          </>
        }
        acoes={
          <div className="grupo-botoes" role="group" aria-label="Escopo">
            <button type="button" className="botao" aria-pressed={!equipe} onClick={() => definirParametro(rota, 'equipe', null)}>
              Minhas
            </button>
            <button type="button" className="botao" aria-pressed={equipe} onClick={() => definirParametro(rota, 'equipe', '1')}>
              Equipe
            </button>
          </div>
        }
      />
      <div className="faixa-kpi meu-dia-kpis">
        <Kpi rotulo="Tarefas vencidas" escopo={escopoKpi} valor={dia.vencidas.length} tom={dia.vencidas.length > 0 ? 'negativo' : 'normal'} />
        <Kpi rotulo="Para hoje" escopo={escopoKpi} valor={dia.hoje.length} />
        <Kpi rotulo="Reuniões nos próximos 7 dias" escopo={escopoKpi} valor={dia.reunioesProximas.length} />
        <Kpi rotulo="Clientes sem contato no prazo" escopo={escopoKpi} valor={dia.semContato.length} />
      </div>
      <div className="grade grade-lateral">
        <div className="meu-dia-coluna">
          <Cartao
            titulo="Vencidas"
            acoes={
              dia.vencidas.length > LIMITE_ITENS_LISTA ? (
                <Link para="/tarefas" className="botao fantasma mini">
                  Ver todas em Tarefas
                </Link>
              ) : undefined
            }
          >
            <TabelaTarefas tarefas={dia.vencidas.slice(0, LIMITE_ITENS_LISTA)} agora={agora} mostrarResponsavel={equipe} vazio="Nenhuma tarefa vencida." />
          </Cartao>
          <Cartao
            titulo="Para hoje"
            acoes={
              dia.hoje.length > LIMITE_ITENS_LISTA ? (
                <Link para="/tarefas" className="botao fantasma mini">
                  Ver todas em Tarefas
                </Link>
              ) : undefined
            }
          >
            <TabelaTarefas tarefas={dia.hoje.slice(0, LIMITE_ITENS_LISTA)} agora={agora} mostrarResponsavel={equipe} vazio="Nada com prazo para hoje." />
          </Cartao>
          <Cartao
            titulo="Retornos programados"
            acoes={
              dia.retornos.length > LIMITE_ITENS_LISTA ? (
                <Link para="/tarefas" className="botao fantasma mini">
                  Ver todas em Tarefas
                </Link>
              ) : undefined
            }
          >
            <TabelaTarefas tarefas={dia.retornos.slice(0, LIMITE_ITENS_LISTA)} agora={agora} mostrarResponsavel={equipe} vazio="Nenhum retorno programado para os próximos dias." />
          </Cartao>
        </div>
        <div className="meu-dia-coluna">
          <Cartao titulo="Reuniões próximas" acoes={<Link para="/agenda" className="botao fantasma mini">Abrir agenda</Link>}>
            {dia.reunioesProximas.length === 0 ? (
              <p className="meu-dia-vazio">Nenhuma reunião agendada nos próximos 7 dias.</p>
            ) : (
              <>
                <ul className="meu-dia-lista">
                  {dia.reunioesProximas.slice(0, LIMITE_ITENS_LISTA).map((e) => (
                    <li key={e.id} className="meu-dia-item-reuniao">
                      <div className="meu-dia-meta-reuniao">
                        <span className="num">{formatarDataHora(e.inicio)}–{formatarHora(e.fim)}</span>
                        {e.clienteId && <span>{nomeCliente(mapas.clientes.get(e.clienteId))}</span>}
                        {equipe && <span>{nomeResponsavel(mapas, e.responsavelId)}</span>}
                      </div>
                      <button type="button" className="botao fantasma mini forte meu-dia-botao-evento" onClick={() => setEvento(e.id)}>
                        {e.titulo}
                      </button>
                    </li>
                  ))}
                </ul>
                {dia.reunioesProximas.length > LIMITE_ITENS_LISTA && (
                  <div className="meu-dia-rodape-lista">
                    <Link para="/agenda" className="botao fantasma mini">
                      Ver todas na Agenda
                    </Link>
                  </div>
                )}
              </>
            )}
          </Cartao>
          <Cartao
            titulo="Sem contato conforme a periodicidade"
            acoes={
              dia.semContato.length > LIMITE_ITENS_LISTA ? (
                <Link para="/clientes" className="botao fantasma mini">
                  Ver todos em Clientes
                </Link>
              ) : undefined
            }
          >
            {dia.semContato.length === 0 ? (
              <p className="meu-dia-vazio">Todos os clientes estão dentro da periodicidade de contato.</p>
            ) : (
              <ul className="meu-dia-lista">
                {dia.semContato.slice(0, LIMITE_ITENS_LISTA).map(({ cliente, situacao }) => (
                  <li key={cliente.id} className="meu-dia-item-contato">
                    <div className="meu-dia-contato-info">
                      <Link para={`/clientes/${cliente.id}`} className="forte">
                        {cliente.nome}
                      </Link>
                      <div className="mini suave num">
                        {situacao.estado === 'sem_contato_registrado'
                          ? 'Sem contato registrado'
                          : `último em ${formatarData(situacao.ultimo.em?.slice(0, 10)).slice(0, 5)} · ${plural(situacao.diasAtraso ?? 0, 'dia', 'dias')} além dos ${situacao.periodicidadeDias} combinados`}
                      </div>
                    </div>
                    <button type="button" className="botao mini" onClick={() => setRegistrar(cliente.id)}>
                      Registrar conversa
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </Cartao>
        </div>
      </div>
      <DetalheEvento eventoId={evento} aoFechar={() => setEvento(null)} />
      <FormInteracao aberto={registrar !== null} aoFechar={() => setRegistrar(null)} clienteId={registrar} />
    </div>
  )
}
