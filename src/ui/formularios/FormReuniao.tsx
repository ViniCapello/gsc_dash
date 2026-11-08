import { useState, type SubmitEvent } from 'react'
import type { CanalInteracao, Evento, Id } from '../../domain'
import { registrarReuniaoRealizada, useDb, useStore } from '../../store'
import { Campo, Modal } from '../componentes'
import { focarPrimeiroErro } from '../foco'
import { listaDeTexto, textoOuNull } from '../consultas'
import { formatarDataHora } from '../formato'

/** Marca a reunião como realizada e registra o resumo digitado pelo consultor (nada é preenchido automaticamente). */
export function FormReuniao({
  evento,
  aoFechar,
  aoSalvar,
}: {
  evento: Evento | null
  aoFechar: () => void
  aoSalvar?: (interacaoId: Id | null, evento: Evento) => void
}) {
  return evento ? <ConteudoFormReuniao evento={evento} aoFechar={aoFechar} aoSalvar={aoSalvar} /> : null
}

function ConteudoFormReuniao({
  evento,
  aoFechar,
  aoSalvar,
}: {
  evento: Evento
  aoFechar: () => void
  aoSalvar?: (interacaoId: Id | null, evento: Evento) => void
}) {
  const db = useDb()
  const store = useStore()
  const nomes = evento.participantes
    .map((p) =>
      p.tipo === 'cliente'
        ? db.clientes.find((c) => c.id === p.id)?.nome
        : p.tipo === 'contato'
          ? db.contatos.find((c) => c.id === p.id)?.nome
          : db.responsaveis.find((r) => r.id === p.id)?.nome,
    )
    .filter(Boolean)
  const [assunto, setAssunto] = useState(evento.assunto ?? evento.titulo)
  const [resumo, setResumo] = useState('')
  const [participantes, setParticipantes] = useState(nomes.join(', '))
  const [decisoes, setDecisoes] = useState('')
  const [proximoPasso, setProximoPasso] = useState('')
  const [canal, setCanal] = useState<CanalInteracao>(evento.link ? 'online' : 'presencial')
  const [erros, setErros] = useState<Record<string, string>>({})

  function salvar(ev: SubmitEvent<HTMLFormElement>) {
    ev.preventDefault()
    const form = ev.currentTarget
    const falhar = (campo: string, mensagem: string) => {
      setErros({ [campo]: mensagem })
      requestAnimationFrame(() => focarPrimeiroErro(form))
    }
    if (evento.clienteId && !resumo.trim()) return falhar('resumo', 'Escreva o resumo do que foi tratado na reunião.')
    let interacaoId: Id | null = null
    store.executar((base, ctx) => {
      const r = registrarReuniaoRealizada(
        base,
        evento.id,
        {
          assunto: assunto.trim() || evento.titulo,
          resumo: resumo.trim(),
          participantes: listaDeTexto(participantes),
          decisoes: textoOuNull(decisoes),
          proximoPasso: textoOuNull(proximoPasso),
          canal,
        },
        ctx,
      )
      interacaoId = r.interacaoId
      return r.db
    })
    aoSalvar?.(interacaoId, evento)
    aoFechar()
  }

  return (
    <Modal
      titulo="Registrar reunião realizada"
      aberto
      aoFechar={aoFechar}
      largo
      rodape={
        <>
          <button type="button" className="botao" onClick={aoFechar}>
            Cancelar
          </button>
          <button type="submit" form="form-reuniao" className="botao primario">
            Marcar como realizada
          </button>
        </>
      }
    >
      <p className="pequeno suave">
        {evento.titulo}, {formatarDataHora(evento.inicio)}. A data do contato será a data da reunião.
      </p>
      <form id="form-reuniao" className="formulario" onSubmit={salvar} noValidate>
        <Campo rotulo="Assunto">
          <input value={assunto} onChange={(e) => setAssunto(e.target.value)} autoComplete="off" />
        </Campo>
        <Campo rotulo="Formato" ajuda="Obrigatório.">
          <select aria-required="true" value={canal} onChange={(e) => setCanal(e.target.value as CanalInteracao)}>
            <option value="presencial">Reunião presencial</option>
            <option value="online">Reunião online</option>
            <option value="telefone">Telefone</option>
          </select>
        </Campo>
        <Campo rotulo="Resumo" className="inteiro" ajuda="Obrigatório quando há cliente vinculado." erro={erros.resumo}>
          <textarea aria-required={!!evento.clienteId} value={resumo} onChange={(e) => setResumo(e.target.value)} rows={4} />
        </Campo>
        <Campo rotulo="Participantes" ajuda="Separe por vírgula. Confira quem de fato participou." className="inteiro">
          <input value={participantes} onChange={(e) => setParticipantes(e.target.value)} autoComplete="off" />
        </Campo>
        <Campo rotulo="Decisões">
          <textarea value={decisoes} onChange={(e) => setDecisoes(e.target.value)} rows={2} />
        </Campo>
        <Campo rotulo="Próximo passo combinado">
          <textarea value={proximoPasso} onChange={(e) => setProximoPasso(e.target.value)} rows={2} />
        </Campo>
      </form>
    </Modal>
  )
}
