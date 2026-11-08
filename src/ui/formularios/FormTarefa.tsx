import { useState, type SubmitEvent } from 'react'
import type { Id, Prioridade, StatusTarefa, Tarefa, TipoTarefa, Vinculo } from '../../domain'
import { ehDataLocalValida } from '../../domain'
import { criarTarefa, editarTarefa, mudarStatusTarefa, useDb, useStore } from '../../store'
import { Campo, Modal } from '../componentes'
import { focarPrimeiroErro } from '../foco'
import { camposDoPrazo, clientesAtivosNaLista, prazoDosCampos, textoOuNull } from '../consultas'
import { PRIORIDADES, STATUS_TAREFA, TIPOS_TAREFA, opcoes } from '../rotulos'
import { SeletorVinculo, valorParaVinculo, vinculoParaValor } from './SeletorVinculo'

export interface PreenchimentoTarefa {
  titulo?: string
  descricao?: string | null
  tipo?: TipoTarefa
  prioridade?: Prioridade
  vinculo?: Vinculo | null
  interacaoOrigemId?: Id | null
  responsavelId?: Id
}

export interface PropsFormTarefa {
  aberto: boolean
  aoFechar: () => void
  clienteId?: Id | null
  tarefa?: Tarefa | null
  preenchimento?: PreenchimentoTarefa
  aoSalvar?: (id: Id) => void
}

export function FormTarefa(props: PropsFormTarefa) {
  return props.aberto ? <ConteudoFormTarefa {...props} /> : null
}

function ConteudoFormTarefa({ aberto, aoFechar, clienteId, tarefa, preenchimento, aoSalvar }: PropsFormTarefa) {
  const db = useDb()
  const store = useStore()
  const prazoInicial = camposDoPrazo(tarefa?.prazo ?? null)
  const [titulo, setTitulo] = useState(tarefa?.titulo ?? preenchimento?.titulo ?? '')
  const [descricao, setDescricao] = useState(tarefa?.descricao ?? preenchimento?.descricao ?? '')
  const [tipo, setTipo] = useState<TipoTarefa>(tarefa?.tipo ?? preenchimento?.tipo ?? 'retornar_contato')
  const [cliente, setCliente] = useState<string>(tarefa?.clienteId ?? clienteId ?? '')
  const [responsavel, setResponsavel] = useState<string>(tarefa?.responsavelId ?? preenchimento?.responsavelId ?? db.config.usuarioAtualId)
  const [data, setData] = useState(prazoInicial.data)
  const [hora, setHora] = useState(prazoInicial.hora)
  const [prioridade, setPrioridade] = useState<Prioridade>(tarefa?.prioridade ?? preenchimento?.prioridade ?? 'media')
  const [status, setStatus] = useState<StatusTarefa>(tarefa?.status ?? 'pendente')
  const [vinculo, setVinculo] = useState(vinculoParaValor(tarefa?.vinculo ?? preenchimento?.vinculo ?? null))
  const [erros, setErros] = useState<Record<string, string>>({})

  function salvar(ev: SubmitEvent<HTMLFormElement>) {
    ev.preventDefault()
    const form = ev.currentTarget
    const e: Record<string, string> = {}
    const prazo = prazoDosCampos(data, hora)
    if (!titulo.trim()) e.titulo = 'Informe o título.'
    if (prazo === 'invalido') e[ehDataLocalValida(data) ? 'hora' : 'prazo'] = 'Data ou hora inválida.'
    if (!responsavel) e.responsavel = 'Escolha o responsável.'
    setErros(e)
    if (Object.keys(e).length || prazo === 'invalido') {
      requestAnimationFrame(() => focarPrimeiroErro(form))
      return
    }
    const dados = {
      titulo: titulo.trim(),
      descricao: textoOuNull(descricao),
      clienteId: cliente || null,
      responsavelId: responsavel,
      tipo,
      prazo,
      prioridade,
      vinculo: valorParaVinculo(vinculo),
    }
    let id: Id = tarefa?.id ?? ''
    store.executar((base, ctx) => {
      if (tarefa) {
        const editada = editarTarefa(base, tarefa.id, dados, ctx)
        return status !== tarefa.status ? mudarStatusTarefa(editada, tarefa.id, status, ctx) : editada
      }
      const r = criarTarefa(base, { ...dados, status, interacaoOrigemId: preenchimento?.interacaoOrigemId ?? null }, ctx)
      id = r.id
      return r.db
    })
    aoSalvar?.(id)
    aoFechar()
  }

  return (
    <Modal
      titulo={tarefa ? 'Editar tarefa' : 'Nova tarefa'}
      aberto={aberto}
      aoFechar={aoFechar}
      rodape={
        <>
          <button type="button" className="botao" onClick={aoFechar}>
            Cancelar
          </button>
          <button type="submit" form="form-tarefa" className="botao primario">
            {tarefa ? 'Salvar tarefa' : 'Criar tarefa'}
          </button>
        </>
      }
    >
      <form id="form-tarefa" className="formulario" onSubmit={salvar} noValidate>
        <Campo rotulo="Título" erro={erros.titulo} className="inteiro" ajuda="Obrigatório.">
          <input aria-required="true" value={titulo} onChange={(e) => setTitulo(e.target.value)} autoComplete="off" />
        </Campo>
        <Campo rotulo="Tipo" ajuda="Obrigatório.">
          <select aria-required="true" value={tipo} onChange={(e) => setTipo(e.target.value as TipoTarefa)}>
            {opcoes(TIPOS_TAREFA).map(([v, r]) => (
              <option key={v} value={v}>
                {r}
              </option>
            ))}
          </select>
        </Campo>
        <Campo rotulo="Cliente">
          <select value={cliente} onChange={(e) => setCliente(e.target.value)} disabled={!!clienteId}>
            <option value="">Sem cliente (tarefa interna)</option>
            {clientesAtivosNaLista(db).map((c) => (
              <option key={c.id} value={c.id}>
                {c.nome}
              </option>
            ))}
          </select>
        </Campo>
        <Campo rotulo="Responsável" erro={erros.responsavel} ajuda="Obrigatório.">
          <select aria-required="true" value={responsavel} onChange={(e) => setResponsavel(e.target.value)}>
            {db.responsaveis.map((r) => (
              <option key={r.id} value={r.id}>
                {r.nome}
              </option>
            ))}
          </select>
        </Campo>
        <Campo rotulo="Prioridade" ajuda="Obrigatório.">
          <select aria-required="true" value={prioridade} onChange={(e) => setPrioridade(e.target.value as Prioridade)}>
            {opcoes(PRIORIDADES).map(([v, r]) => (
              <option key={v} value={v}>
                {r}
              </option>
            ))}
          </select>
        </Campo>
        <Campo rotulo="Prazo (data)" erro={erros.prazo} ajuda="Sem data: fica na lista de pendências sem prazo.">
          <input type="date" value={data} onChange={(e) => setData(e.target.value)} />
        </Campo>
        <Campo rotulo="Horário (opcional)" erro={erros.hora} ajuda="Sem horário, vence ao fim do dia (horário de Brasília).">
          <input type="time" value={hora} onChange={(e) => setHora(e.target.value)} disabled={!data} />
        </Campo>
        <Campo rotulo="Status" ajuda="Obrigatório.">
          <select aria-required="true" value={status} onChange={(e) => setStatus(e.target.value as StatusTarefa)}>
            {opcoes(STATUS_TAREFA).map(([v, r]) => (
              <option key={v} value={v}>
                {r}
              </option>
            ))}
          </select>
        </Campo>
        <Campo rotulo="Vínculo (opcional)">
          <SeletorVinculo db={db} clienteId={cliente || null} tipos={['meta', 'divida', 'imovel', 'reuniao', 'oportunidade']} valor={vinculo} aoMudar={setVinculo} />
        </Campo>
        <Campo rotulo="Descrição" className="inteiro">
          <textarea value={descricao} onChange={(e) => setDescricao(e.target.value)} rows={3} />
        </Campo>
        {tipo === 'retornar_contato' && (
          <p className="ajuda inteiro">
            Uma tarefa de retornar contato não prova que houve conversa. O último contato só muda quando uma interação realizada é registrada.
          </p>
        )}
      </form>
    </Modal>
  )
}
