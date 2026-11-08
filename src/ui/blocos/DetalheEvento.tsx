import { useState } from 'react'
import type { Evento, Id } from '../../domain'
import { cancelarSerieAPartirDe, mudarStatusEvento, useDb, useStore } from '../../store'
import { Etiqueta, Modal } from '../componentes'
import { MenuMais } from '../MenuMais'
import type { ItemMenuMais } from '../MenuMais'
import { nomeCliente, nomeResponsavel, useMapas } from '../consultas'
import { formatarDataHora, formatarHora, formatarMes } from '../formato'
import { FormEvento } from '../formularios/FormEvento'
import { FormReuniao } from '../formularios/FormReuniao'
import { FormTarefa } from '../formularios/FormTarefa'
import { STATUS_EVENTO, TIPOS_EVENTO } from '../rotulos'
import { Link } from '../rotas'
import { useExclusao } from './Exclusao'

export function EtiquetaStatusEvento({ status }: { status: Evento['status'] }) {
  const tom = status === 'realizada' ? 'positivo' : status === 'agendada' ? 'primaria' : 'contorno'
  return <Etiqueta tom={tom}>{STATUS_EVENTO[status]}</Etiqueta>
}

/** Detalhe de um compromisso com as ações possíveis conforme o status. */
export function DetalheEvento({ eventoId, aoFechar }: { eventoId: Id | null; aoFechar: () => void }) {
  const db = useDb()
  const store = useStore()
  const mapas = useMapas()
  const [editando, setEditando] = useState(false)
  const [realizando, setRealizando] = useState<Evento | null>(null)
  const [proximaAcao, setProximaAcao] = useState<{ clienteId: Id; titulo: string; descricao: string | null } | null>(null)
  const { excluir, elemento } = useExclusao()
  const evento = db.eventos.find((e) => e.id === eventoId) ?? null

  if (!evento) {
    return (
      <>
        <FormTarefa
          aberto={proximaAcao !== null}
          aoFechar={() => {
            setProximaAcao(null)
            aoFechar()
          }}
          clienteId={proximaAcao?.clienteId}
          preenchimento={{ titulo: proximaAcao?.titulo, descricao: proximaAcao?.descricao, tipo: 'retornar_contato' }}
        />
        {elemento}
      </>
    )
  }

  const serieId = evento.serieId
  const serie = serieId ? db.series.find((s) => s.id === serieId) : null
  const agendada = evento.status === 'agendada'
  const acoes: ItemMenuMais[] = []
  if (agendada) {
    if (evento.tipo === 'reuniao') {
      acoes.push(
        { rotulo: 'Reagendar ou editar', aoAcionar: () => setEditando(true) },
        { rotulo: 'Não realizada', aoAcionar: () => store.executar((b, ctx) => mudarStatusEvento(b, evento.id, 'nao_realizada', ctx)) },
      )
    }
    acoes.push({
      rotulo: serie ? 'Cancelar esta ocorrência' : 'Cancelar compromisso',
      aoAcionar: () => store.executar((b, ctx) => mudarStatusEvento(b, evento.id, 'cancelada', ctx)),
      perigo: true,
    })
    const ocorrencia = evento.ocorrenciaChave
    if (serie && ocorrencia) acoes.push({
      rotulo: 'Cancelar desta em diante', perigo: true,
      aoAcionar: () => store.executar((b, ctx) => cancelarSerieAPartirDe(b, serie.id, ocorrencia, ctx)),
    })
  }
  acoes.push(serieId === null ? {
    rotulo: 'Excluir compromisso', perigo: true,
    aoAcionar: () => excluir({
      alvo: { colecao: 'eventos', id: evento.id },
      titulo: 'Excluir compromisso',
      descricao: <>O compromisso {evento.titulo}, em {formatarDataHora(evento.inicio)}, será excluído.</>,
      feito: 'Compromisso excluído', aoExcluir: aoFechar,
    }),
  } : {
    rotulo: 'Excluir série', perigo: true,
    aoAcionar: () => excluir({
      alvo: { colecao: 'series', id: serieId },
      titulo: 'Excluir série',
      descricao: <>A série {serie?.titulo ?? evento.titulo} será excluída. As ocorrências agendadas ou canceladas saem da agenda e as já realizadas ficam como compromissos avulsos.</>,
      feito: 'Série excluída', aoExcluir: aoFechar,
    }),
  })

  return (
    <>
      <Modal
        titulo={evento.titulo}
        aberto={!editando && !realizando}
        aoFechar={aoFechar}
        rodape={
          <>
            {agendada ? (
              <button type="button" className="botao primario" onClick={() => evento.tipo === 'reuniao' ? setRealizando(evento) : setEditando(true)}>
                {evento.tipo === 'reuniao' ? 'Marcar como realizada' : 'Reagendar ou editar'}
              </button>
            ) : evento.status !== 'realizada' ? (
              <button type="button" className="botao" onClick={() => store.executar((b, ctx) => mudarStatusEvento(b, evento.id, 'agendada', ctx))}>
                Voltar para agendada
              </button>
            ) : (
              <button type="button" className="botao" onClick={aoFechar}>Fechar</button>
            )}
            <MenuMais aria-label={`Mais ações para o compromisso: ${evento.titulo}`} itens={acoes} />
          </>
        }
      >
        <dl className="formulario pequeno detalhe-evento-dados">
          <div>
            <dt className="suave">Quando</dt>
            <dd className="sem-margem">
              {formatarDataHora(evento.inicio)} até {formatarHora(evento.fim)} (horário de Brasília)
            </dd>
          </div>
          <div>
            <dt className="suave">Status</dt>
            <dd className="sem-margem">
              <EtiquetaStatusEvento status={evento.status} /> {TIPOS_EVENTO[evento.tipo]}
              {!evento.bloqueiaAgenda && <span className="suave"> (não ocupa horário)</span>}
            </dd>
          </div>
          <div>
            <dt className="suave">Cliente</dt>
            <dd className="sem-margem">
              {evento.clienteId ? <Link para={`/clientes/${evento.clienteId}`}>{nomeCliente(mapas.clientes.get(evento.clienteId))}</Link> : 'Sem cliente'}
            </dd>
          </div>
          <div>
            <dt className="suave">Responsável</dt>
            <dd className="sem-margem">{nomeResponsavel(mapas, evento.responsavelId)}</dd>
          </div>
          {(evento.local || evento.link) && (
            <div className="inteiro">
              <dt className="suave">Local ou link</dt>
              <dd className="sem-margem quebra">
                {evento.local}
                {evento.local && evento.link ? '; ' : ''}
                {evento.link && (
                  <a href={evento.link} target="_blank" rel="noreferrer">
                    {evento.link}
                  </a>
                )}
              </dd>
            </div>
          )}
          {evento.assunto && (
            <div className="inteiro">
              <dt className="suave">Assunto</dt>
              <dd className="sem-margem">{evento.assunto}</dd>
            </div>
          )}
          {serie && (
            <div className="inteiro">
              <dt className="suave">Série mensal</dt>
              <dd className="sem-margem">
                {serie.titulo}: dia {serie.diaDoMes} às {serie.horaInicio}, de {formatarMes(serie.mesInicio)} a {formatarMes(serie.mesFim)}
                {evento.excecaoSerie ? '. Esta ocorrência foi alterada individualmente.' : ''}
              </dd>
            </div>
          )}
          {evento.interacaoId && (
            <div className="inteiro">
              <dt className="suave">Resumo</dt>
              <dd className="sem-margem texto-pre">{db.interacoes.find((i) => i.id === evento.interacaoId)?.resumo ?? 'Resumo não encontrado.'}</dd>
            </div>
          )}
        </dl>
        {evento.historico.length > 1 && (
          <details className="mt">
            <summary className="pequeno">Histórico de alterações ({evento.historico.length})</summary>
            <ul className="pequeno">
              {evento.historico.map((h, i) => (
                <li key={i}>
                  {formatarDataHora(h.em)}:{' '}
                  {h.acao === 'reagendado'
                    ? `reagendado de ${formatarDataHora(h.de)} para ${formatarDataHora(h.para)}`
                    : h.acao === 'status'
                      ? `status de ${STATUS_EVENTO[h.de as Evento['status']] ?? h.de} para ${STATUS_EVENTO[h.para as Evento['status']] ?? h.para}`
                      : h.acao === 'criado'
                        ? 'criado'
                        : 'editado'}{' '}
                  ({nomeResponsavel(mapas, h.autorId)})
                </li>
              ))}
            </ul>
          </details>
        )}
      </Modal>
      <FormEvento aberto={editando} aoFechar={() => setEditando(false)} evento={evento} />
      <FormReuniao
        evento={realizando}
        aoFechar={() => setRealizando(null)}
        aoSalvar={(_, ev) => {
          if (ev.clienteId) setProximaAcao({ clienteId: ev.clienteId, titulo: `Próxima ação: ${ev.titulo}`, descricao: null })
        }}
      />
      <FormTarefa
        aberto={proximaAcao !== null}
        aoFechar={() => setProximaAcao(null)}
        clienteId={proximaAcao?.clienteId}
        preenchimento={{ titulo: proximaAcao?.titulo, descricao: proximaAcao?.descricao, tipo: 'retornar_contato' }}
      />
      {elemento}
    </>
  )
}
