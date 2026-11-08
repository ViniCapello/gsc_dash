import { useId, useMemo, useState } from 'react'
import { epochMs, mesDe, type Id } from '../../domain'
import { ordenarPorPrazo, tarefaAberta } from '../../crm'
import { cancelarSerieAPartirDe, useDb, useStore } from '../../store'
import { AjudaInformacao } from '../../ui/AjudaInformacao'
import { Cartao, MenuMais, Vazio } from '../../ui/componentes'
import { nomeResponsavel, useMapas } from '../../ui/consultas'
import { formatarDataHora, formatarHora, formatarMes, plural } from '../../ui/formato'
import { FormEvento } from '../../ui/formularios/FormEvento'
import { FormInteracao } from '../../ui/formularios/FormInteracao'
import { FormSerie } from '../../ui/formularios/FormSerie'
import { FormTarefa } from '../../ui/formularios/FormTarefa'
import { DetalheEvento, EtiquetaStatusEvento } from '../../ui/blocos/DetalheEvento'
import { LinhaTempo } from '../../ui/blocos/LinhaTempo'
import { ModalModelo } from '../../ui/blocos/ModalModelo'
import { TabelaTarefas } from '../../ui/blocos/TabelaTarefas'
import { TIPOS_EVENTO } from '../../ui/rotulos'
import type { PropsAba } from './FichaCliente'

export function AbaConversas({ cliente, agora }: PropsAba) {
  const db = useDb()
  const idTitulo = useId()
  const [familia, setFamilia] = useState(false)
  const [registrar, setRegistrar] = useState<'contato' | 'nota_interna' | null>(null)
  const integrantes = useMemo(
    () => (cliente.familiaId ? db.clientes.filter((c) => c.familiaId === cliente.familiaId).map((c) => c.id) : [cliente.id]),
    [db.clientes, cliente],
  )
  const ids = familia ? integrantes : [cliente.id]
  return (
    <Cartao
      titulo={
        <span className="ficha-titulo-ajuda">
          <span id={idTitulo}>Histórico de conversas e linha do tempo</span>
          <AjudaInformacao rotuloId={idTitulo}>
            Filtra só os registros deste cliente. A família aparece consolidada apenas quando você marcar a opção.
          </AjudaInformacao>
        </span>
      }
      acoes={
        <>
          {integrantes.length > 1 && (
            <label className="campo-check">
              <input type="checkbox" checked={familia} onChange={(e) => setFamilia(e.target.checked)} />
              Ver família consolidada ({integrantes.length} cadastros)
            </label>
          )}
          <button type="button" className="botao primario" onClick={() => setRegistrar('contato')}>
            Registrar conversa
          </button>
          <MenuMais
            aria-label="Mais ações de conversas"
            itens={[{ rotulo: 'Nota interna', aoAcionar: () => setRegistrar('nota_interna') }]}
          />
        </>
      }
    >
      <LinhaTempo clienteIds={ids} mostrarCliente={familia} agora={agora} />
      <FormInteracao aberto={registrar !== null} aoFechar={() => setRegistrar(null)} clienteId={cliente.id} tipoInicial={registrar ?? 'contato'} key={registrar ?? 'x'} />
    </Cartao>
  )
}

export function AbaTarefas({ cliente, agora }: PropsAba) {
  const db = useDb()
  const idTitulo = useId()
  const [verTodas, setVerTodas] = useState(false)
  const [nova, setNova] = useState(false)
  const [modelo, setModelo] = useState(false)
  const tarefas = useMemo(
    () => ordenarPorPrazo(db.tarefas.filter((t) => t.clienteId === cliente.id && (verTodas || tarefaAberta(t)))),
    [db.tarefas, cliente.id, verTodas],
  )
  return (
    <Cartao
      titulo={
        <span className="ficha-titulo-ajuda">
          <span id={idTitulo}>Tarefas e retornos do cliente</span>
          <AjudaInformacao rotuloId={idTitulo}>
            As mesmas tarefas aparecem na visão geral, em Meu dia e na agenda (registro único).
          </AjudaInformacao>
        </span>
      }
      acoes={
        <>
          <label className="campo-check">
            <input type="checkbox" checked={verTodas} onChange={(e) => setVerTodas(e.target.checked)} />
            Incluir concluídas e canceladas
          </label>
          <button type="button" className="botao primario" onClick={() => setNova(true)}>
            Criar tarefa
          </button>
          <MenuMais
            aria-label="Mais ações de tarefas"
            itens={[{ rotulo: 'Aplicar modelo', aoAcionar: () => setModelo(true) }]}
          />
        </>
      }
    >
      <TabelaTarefas tarefas={tarefas} agora={agora} mostrarCliente={false} vazio="Nenhuma tarefa aberta para este cliente." />
      <FormTarefa aberto={nova} aoFechar={() => setNova(false)} clienteId={cliente.id} />
      {modelo && <ModalModelo aoFechar={() => setModelo(false)} clienteInicial={cliente.id} clienteFixo />}
    </Cartao>
  )
}

export function AbaAgenda({ cliente, agora }: PropsAba) {
  const db = useDb()
  const store = useStore()
  const mapas = useMapas()
  const idTituloAgenda = useId()
  const idTituloSeries = useId()
  const [aberto, setAberto] = useState<Id | null>(null)
  const [novo, setNovo] = useState(false)
  const [serie, setSerie] = useState(false)
  const eventos = db.eventos.filter((e) => e.clienteId === cliente.id)
  const futuros = eventos.filter((e) => epochMs(e.inicio) > epochMs(agora)).sort((a, b) => epochMs(a.inicio) - epochMs(b.inicio))
  const passados = eventos.filter((e) => epochMs(e.inicio) <= epochMs(agora)).sort((a, b) => epochMs(b.inicio) - epochMs(a.inicio))
  const series = db.series.filter((s) => s.clienteId === cliente.id)

  const lista = (itens: typeof eventos) =>
    itens.length === 0 ? (
      <Vazio titulo="Nada aqui." />
    ) : (
      <div className="agenda-dia">
        {itens.map((e) => (
          <div key={e.id} className="item-agenda">
            <span className="num pequeno">
              {formatarDataHora(e.inicio)}–{formatarHora(e.fim)}
            </span>
            <span>
              <button type="button" className="botao fantasma mini forte" onClick={() => setAberto(e.id)}>
                {e.titulo}
              </button>
              <span className="mini suave">
                {' '}
                {TIPOS_EVENTO[e.tipo]}; {nomeResponsavel(mapas, e.responsavelId)}
                {e.serieId ? '; série mensal' : ''}
              </span>
            </span>
            <EtiquetaStatusEvento status={e.status} />
          </div>
        ))}
      </div>
    )

  return (
    <>
      <Cartao
        titulo={
          <span className="ficha-titulo-ajuda">
            <span id={idTituloAgenda}>Próximos compromissos</span>
            <AjudaInformacao rotuloId={idTituloAgenda}>
              Reagendar altera o mesmo evento preservando o histórico. Em séries recorrentes, cada ocorrência é criada uma vez, com o identificador da série e do mês.
            </AjudaInformacao>
          </span>
        }
        acoes={
          <>
            <button type="button" className="botao primario" onClick={() => setNovo(true)}>
              Agendar reunião
            </button>
            <MenuMais
              aria-label="Mais ações da agenda"
              itens={[{ rotulo: 'Série mensal de revisões', aoAcionar: () => setSerie(true) }]}
            />
          </>
        }
      >
        {lista(futuros)}
      </Cartao>
      {series.length > 0 && (
        <Cartao
          titulo={
            <span className="ficha-titulo-ajuda">
              <span id={idTituloSeries}>Séries recorrentes</span>
              <AjudaInformacao rotuloId={idTituloSeries}>
                Cada ocorrência é criada uma vez, com o identificador da série e do mês.
              </AjudaInformacao>
            </span>
          }
        >
          <ul className="pilha ficha-lista-limpa">
            {series.map((s) => (
              <li key={s.id} className="linha-entre">
                <span>
                  <span className="forte">{s.titulo}</span>{' '}
                  <span className="pequeno suave">
                    dia {s.diaDoMes} às {s.horaInicio}, {formatarMes(s.mesInicio)} a {formatarMes(s.mesFim)};{' '}
                    {plural(db.eventos.filter((e) => e.serieId === s.id).length, 'ocorrência', 'ocorrências')}
                    {s.status === 'encerrada' ? '; encerrada' : ''}
                  </span>
                </span>
                {s.status === 'ativa' && mesDe(agora.slice(0, 10)) <= s.mesFim && (
                  <button
                    type="button"
                    className="botao mini perigo"
                    onClick={() => store.executar((b, ctx) => cancelarSerieAPartirDe(b, s.id, mesDe(agora.slice(0, 10)) > s.mesInicio ? mesDe(agora.slice(0, 10)) : s.mesInicio, ctx))}
                  >
                    Encerrar a partir deste mês
                  </button>
                )}
              </li>
            ))}
          </ul>
        </Cartao>
      )}
      <Cartao titulo="Compromissos anteriores">{lista(passados)}</Cartao>
      <DetalheEvento eventoId={aberto} aoFechar={() => setAberto(null)} />
      <FormEvento aberto={novo} aoFechar={() => setNovo(false)} clienteId={cliente.id} dataInicial={agora.slice(0, 10)} />
      <FormSerie aberto={serie} aoFechar={() => setSerie(false)} clienteId={cliente.id} />
    </>
  )
}
