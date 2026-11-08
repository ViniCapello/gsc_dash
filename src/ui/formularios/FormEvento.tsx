import { useMemo, useState, type SubmitEvent } from 'react'
import { epochMs, type Evento, type Id, type LocalDate, type ParticipanteEvento, type TipoEvento } from '../../domain'
import { sobreposicoes, validarIntervalo } from '../../crm'
import { alterarSerieAPartirDe, criarEvento, editarEvento, useDb, useStore } from '../../store'
import { Aviso, Campo, Modal } from '../componentes'
import { focarPrimeiroErro } from '../foco'
import { clientesAtivosNaLista, instanteDosCampos, partesDoInstante, textoOuNull } from '../consultas'
import { formatarDataHora, formatarHora } from '../formato'
import { TIPOS_EVENTO, opcoes } from '../rotulos'

export interface PropsFormEvento {
  aberto: boolean
  aoFechar: () => void
  clienteId?: Id | null
  evento?: Evento | null
  dataInicial?: LocalDate | null
  aoSalvar?: (id: Id) => void
}

export function FormEvento(props: PropsFormEvento) {
  return props.aberto ? <ConteudoFormEvento {...props} /> : null
}

function ConteudoFormEvento({ aberto, aoFechar, clienteId, evento, dataInicial, aoSalvar }: PropsFormEvento) {
  const db = useDb()
  const store = useStore()
  const ini = evento ? partesDoInstante(evento.inicio) : { data: dataInicial ?? '', hora: '09:00' }
  const fimInicial = evento ? partesDoInstante(evento.fim).hora : '10:00'
  const [titulo, setTitulo] = useState(evento?.titulo ?? '')
  const [tipo, setTipo] = useState<TipoEvento>(evento?.tipo ?? 'reuniao')
  const [cliente, setCliente] = useState<string>(evento?.clienteId ?? clienteId ?? '')
  const [responsavel, setResponsavel] = useState<string>(evento?.responsavelId ?? db.config.usuarioAtualId)
  const [data, setData] = useState(ini.data)
  const [horaInicio, setHoraInicio] = useState(ini.hora)
  const [horaFim, setHoraFim] = useState(fimInicial)
  const [local, setLocal] = useState(evento?.local ?? '')
  const [link, setLink] = useState(evento?.link ?? '')
  const [assunto, setAssunto] = useState(evento?.assunto ?? '')
  const [observacoes, setObservacoes] = useState(evento?.observacoes ?? '')
  const [bloqueia, setBloqueia] = useState(evento?.bloqueiaAgenda ?? true)
  const [participantes, setParticipantes] = useState<ParticipanteEvento[]>(evento?.participantes ?? [])
  const [escopo, setEscopo] = useState<'ocorrencia' | 'serie'>('ocorrencia')
  // "Esta e as próximas" leva para a série título, data/hora, local, link, assunto e responsável;
  // tipo, cliente e ocupação do horário seguem os da série, então ficam travados nesse modo.
  const naSerie = !!evento?.serieId && escopo === 'serie'
  const [erros, setErros] = useState<Record<string, string>>({})

  const inicio = instanteDosCampos(data, horaInicio)
  const fim = instanteDosCampos(data, horaFim)
  const conflitos = useMemo(
    () =>
      inicio && fim && epochMs(fim) > epochMs(inicio) && evento?.status !== 'cancelada'
        ? sobreposicoes(db, { id: evento?.id, responsavelId: responsavel, inicio, fim, bloqueiaAgenda: bloqueia })
        : [],
    [db, inicio, fim, responsavel, bloqueia, evento],
  )

  const contatos = db.contatos.filter((c) => c.clienteId === cliente)
  const marcado = (p: ParticipanteEvento) => participantes.some((x) => x.tipo === p.tipo && x.id === p.id)
  const alternar = (p: ParticipanteEvento) =>
    setParticipantes((lista) => (marcado(p) ? lista.filter((x) => !(x.tipo === p.tipo && x.id === p.id)) : [...lista, p]))

  function salvar(ev: SubmitEvent<HTMLFormElement>) {
    ev.preventDefault()
    const form = ev.currentTarget
    const falhar = (campo: string, mensagem: string) => {
      setErros({ [campo]: mensagem })
      requestAnimationFrame(() => focarPrimeiroErro(form))
    }
    if (!titulo.trim()) return falhar('titulo', 'Informe o título.')
    if (!inicio || !fim) return falhar(!data ? 'data' : !inicio ? 'horaInicio' : 'horaFim', 'Informe data, hora de início e hora de fim válidas.')
    const intervalo = validarIntervalo(inicio, fim)
    if (intervalo) return falhar('horaFim', intervalo)
    if (tipo === 'reuniao' && !cliente) return falhar('cliente', 'Reuniões precisam de um cliente. Para compromissos sem cliente, use "Compromisso interno" ou "Bloqueio de agenda".')
    setErros({})
    const listaParticipantes = cliente && !participantes.some((p) => p.tipo === 'cliente')
      ? [{ tipo: 'cliente' as const, id: cliente }, ...participantes]
      : participantes
    const dados = {
      titulo: titulo.trim(),
      tipo,
      clienteId: cliente || null,
      responsavelId: responsavel,
      participantes: listaParticipantes,
      inicio,
      fim,
      local: textoOuNull(local),
      link: textoOuNull(link),
      assunto: textoOuNull(assunto),
      observacoes: textoOuNull(observacoes),
      bloqueiaAgenda: bloqueia,
    }
    let id: Id = evento?.id ?? ''
    store.executar((base, ctx) => {
      if (evento && evento.serieId && escopo === 'serie' && evento.ocorrenciaChave) {
        const comEdicaoLocal = editarEvento(base, evento.id, { observacoes: dados.observacoes, participantes: dados.participantes }, ctx)
        return alterarSerieAPartirDe(
          comEdicaoLocal,
          evento.serieId,
          evento.ocorrenciaChave,
          {
            titulo: dados.titulo,
            diaDoMes: Number(data.slice(8, 10)),
            horaInicio,
            duracaoMinutos: Math.round((epochMs(fim) - epochMs(inicio)) / 60_000),
            local: dados.local,
            link: dados.link,
            assunto: dados.assunto,
            responsavelId: dados.responsavelId,
          },
          ctx,
        )
      }
      if (evento) return editarEvento(base, evento.id, dados, ctx)
      const r = criarEvento(base, dados, ctx)
      id = r.id
      return r.db
    })
    aoSalvar?.(id)
    aoFechar()
  }

  const responsaveis = db.responsaveis
  return (
    <Modal
      titulo={evento ? (evento.serieId ? 'Editar ocorrência da série' : 'Editar compromisso') : 'Agendar compromisso'}
      aberto={aberto}
      aoFechar={aoFechar}
      largo
      rodape={
        <>
          <button type="button" className="botao" onClick={aoFechar}>
            Cancelar
          </button>
          <button type="submit" form="form-evento" className="botao primario">
            {evento ? 'Salvar alterações' : 'Agendar'}
          </button>
        </>
      }
    >
      <form id="form-evento" className="formulario" onSubmit={salvar} noValidate>
        <Campo rotulo="Título" className="inteiro" ajuda="Obrigatório." erro={erros.titulo}>
          <input aria-required="true" value={titulo} onChange={(e) => setTitulo(e.target.value)} autoComplete="off" />
        </Campo>
        <Campo rotulo="Tipo" ajuda="Obrigatório.">
          <select aria-required="true" value={tipo} disabled={naSerie} onChange={(e) => setTipo(e.target.value as TipoEvento)}>
            {opcoes(TIPOS_EVENTO).map(([v, r]) => (
              <option key={v} value={v}>
                {r}
              </option>
            ))}
          </select>
        </Campo>
        <Campo rotulo="Cliente" ajuda="Obrigatório para reuniões." erro={erros.cliente}>
          <select aria-required={tipo === 'reuniao'} value={cliente} onChange={(e) => setCliente(e.target.value)} disabled={!!clienteId || naSerie}>
            <option value="">Sem cliente</option>
            {clientesAtivosNaLista(db).map((c) => (
              <option key={c.id} value={c.id}>
                {c.nome}
              </option>
            ))}
          </select>
        </Campo>
        <Campo rotulo="Responsável" ajuda="Obrigatório.">
          <select aria-required="true" value={responsavel} onChange={(e) => setResponsavel(e.target.value)}>
            {responsaveis.map((r) => (
              <option key={r.id} value={r.id}>
                {r.nome}
              </option>
            ))}
          </select>
        </Campo>
        <Campo rotulo="Data" ajuda="Obrigatório." erro={erros.data}>
          <input aria-required="true" type="date" value={data} onChange={(e) => setData(e.target.value)} />
        </Campo>
        <Campo rotulo="Início" ajuda="Obrigatório. Horário de Brasília (America/Sao_Paulo)." erro={erros.horaInicio}>
          <input aria-required="true" type="time" value={horaInicio} onChange={(e) => setHoraInicio(e.target.value)} />
        </Campo>
        <Campo rotulo="Fim" ajuda="Obrigatório." erro={erros.horaFim}>
          <input aria-required="true" type="time" value={horaFim} onChange={(e) => setHoraFim(e.target.value)} />
        </Campo>
        <Campo rotulo="Local">
          <input value={local} onChange={(e) => setLocal(e.target.value)} autoComplete="off" />
        </Campo>
        <Campo rotulo="Link da reunião">
          <input type="url" value={link} onChange={(e) => setLink(e.target.value)} autoComplete="off" spellCheck={false} />
        </Campo>
        <Campo rotulo="Assunto" className="inteiro">
          <input value={assunto} onChange={(e) => setAssunto(e.target.value)} autoComplete="off" />
        </Campo>
        <fieldset className="inteiro formulario-grupo">
          <legend className="pequeno suave">Participantes cadastrados</legend>
          <div className="linha">
            {cliente && (
              <label className="campo-check">
                <input type="checkbox" checked readOnly disabled /> Cliente
              </label>
            )}
            {contatos.map((c) => (
              <label key={c.id} className="campo-check">
                <input type="checkbox" checked={marcado({ tipo: 'contato', id: c.id })} onChange={() => alternar({ tipo: 'contato', id: c.id })} />
                {c.nome} ({c.papel})
              </label>
            ))}
            {responsaveis
              .filter((r) => r.id !== responsavel)
              .map((r) => (
                <label key={r.id} className="campo-check">
                  <input type="checkbox" checked={marcado({ tipo: 'responsavel', id: r.id })} onChange={() => alternar({ tipo: 'responsavel', id: r.id })} />
                  {r.nome}
                </label>
              ))}
          </div>
        </fieldset>
        <Campo rotulo="Observações" className="inteiro">
          <textarea value={observacoes} onChange={(e) => setObservacoes(e.target.value)} rows={2} />
        </Campo>
        <label className="campo-check inteiro">
          <input type="checkbox" checked={bloqueia} disabled={naSerie} onChange={(e) => setBloqueia(e.target.checked)} />
          Ocupa o horário na agenda (entra na checagem de sobreposição)
        </label>
        {evento?.serieId && (
          <fieldset className="inteiro formulario-grupo">
            <legend className="pequeno suave">Esta reunião faz parte de uma série mensal</legend>
            <label className="campo-check">
              <input type="radio" name="escopo" checked={escopo === 'ocorrencia'} onChange={() => setEscopo('ocorrencia')} />
              Alterar somente esta ocorrência
            </label>
            <label className="campo-check">
              <input
                type="radio"
                name="escopo"
                checked={escopo === 'serie'}
                onChange={() => {
                  setEscopo('serie')
                  if (evento) {
                    setTipo(evento.tipo)
                    setCliente(evento.clienteId ?? '')
                    setBloqueia(evento.bloqueiaAgenda)
                  }
                }}
              />
              Alterar esta e as próximas (as já realizadas não mudam)
            </label>
            {naSerie && (
              <p className="mini suave">
                Nesta opção mudam título, data e horário, local, link, assunto e responsável. Tipo, cliente e ocupação do horário seguem os da série.
              </p>
            )}
          </fieldset>
        )}
        {conflitos.length > 0 && (
          <div className="inteiro">
            <Aviso>
              <strong>Sobreposição na agenda cadastrada:</strong>{' '}
              {conflitos.map((c) => `${c.titulo} (${formatarDataHora(c.inicio)}–${formatarHora(c.fim)})`).join('; ')}. O aviso considera
              apenas compromissos registrados neste aplicativo; agendas externas não são consultadas.
            </Aviso>
          </div>
        )}
      </form>
    </Modal>
  )
}
