import { useState, type SubmitEvent } from 'react'
import { agoraInstante, ehDataLocalValida, epochMs, type CanalInteracao, type Id, type Interacao } from '../../domain'
import { editarInteracao, registrarInteracao, useDb, useStore } from '../../store'
import { Aviso, Campo, Modal } from '../componentes'
import { focarPrimeiroErro } from '../foco'
import { clientesAtivosNaLista, instanteDosCampos, listaDeTexto, partesDoInstante, textoOuNull } from '../consultas'
import { CANAIS, opcoes } from '../rotulos'
import { SeletorVinculo, valorParaVinculo, vinculoParaValor } from './SeletorVinculo'

export interface PropsFormInteracao {
  aberto: boolean
  aoFechar: () => void
  /** Cliente já definido (ação iniciada dentro da ficha). */
  clienteId?: Id | null
  /** Registro existente para edição. */
  interacao?: Interacao | null
  /** Tipo inicial ao abrir (ex.: botão "Nota interna"). */
  tipoInicial?: Interacao['tipo']
  aoSalvar?: (id: Id) => void
}

export function FormInteracao(props: PropsFormInteracao) {
  return props.aberto ? <ConteudoFormInteracao {...props} /> : null
}

function ConteudoFormInteracao({ aberto, aoFechar, clienteId, interacao, tipoInicial, aoSalvar }: PropsFormInteracao) {
  const db = useDb()
  const store = useStore()
  const agora = partesDoInstante(agoraInstante())
  const inicial = interacao ? partesDoInstante(interacao.ocorridoEm) : agora
  const [cliente, setCliente] = useState<string>(interacao?.clienteId ?? clienteId ?? '')
  const [tipo, setTipo] = useState<Interacao['tipo']>(interacao?.tipo ?? tipoInicial ?? 'contato')
  const [canal, setCanal] = useState<CanalInteracao>(interacao?.canal ?? 'whatsapp')
  const [data, setData] = useState(inicial.data)
  const [hora, setHora] = useState(inicial.hora)
  const [assunto, setAssunto] = useState(interacao?.assunto ?? '')
  const [resumo, setResumo] = useState(interacao?.resumo ?? '')
  const [participantes, setParticipantes] = useState(interacao?.participantes.join(', ') ?? '')
  const [decisoes, setDecisoes] = useState(interacao?.decisoes ?? '')
  const [proximoPasso, setProximoPasso] = useState(interacao?.proximoPasso ?? '')
  const [colado, setColado] = useState(interacao ? interacao.origemRegistro === 'colado' : false)
  const [vinculo, setVinculo] = useState(vinculoParaValor(interacao?.vinculo ?? null))
  const [erros, setErros] = useState<Record<string, string>>({})

  const ocorridoEm = instanteDosCampos(data, hora)
  const noFuturo = ocorridoEm !== null && epochMs(ocorridoEm) > Date.now()

  function salvar(ev: SubmitEvent<HTMLFormElement>) {
    ev.preventDefault()
    const form = ev.currentTarget
    const e: Record<string, string> = {}
    if (!cliente) e.cliente = 'Escolha o cliente.'
    if (!ocorridoEm) e[ehDataLocalValida(data) ? 'hora' : 'data'] = 'Informe data e hora válidas.'
    if (!assunto.trim()) e.assunto = 'Informe o assunto.'
    if (!resumo.trim()) e.resumo = 'Escreva o resumo do que foi conversado.'
    setErros(e)
    if (Object.keys(e).length || !ocorridoEm) {
      requestAnimationFrame(() => focarPrimeiroErro(form))
      return
    }
    const dados = {
      tipo,
      canal: tipo === 'nota_interna' ? null : canal,
      ocorridoEm,
      assunto: assunto.trim(),
      resumo: resumo.trim(),
      participantes: listaDeTexto(participantes),
      decisoes: textoOuNull(decisoes),
      proximoPasso: textoOuNull(proximoPasso),
      vinculo: valorParaVinculo(vinculo),
    }
    let id: Id = interacao?.id ?? ''
    store.executar((base, ctx) => {
      if (interacao) return editarInteracao(base, interacao.id, dados, ctx)
      const r = registrarInteracao(base, { ...dados, clienteId: cliente, origemRegistro: colado ? 'colado' : 'digitado' }, ctx)
      id = r.id
      return r.db
    })
    aoSalvar?.(id)
    aoFechar()
  }

  const clientes = clientesAtivosNaLista(db)
  return (
    <Modal
      titulo={interacao ? 'Editar registro de conversa' : tipo === 'nota_interna' ? 'Registrar nota interna' : 'Registrar conversa'}
      aberto={aberto}
      aoFechar={aoFechar}
      largo
      rodape={
        <>
          <button type="button" className="botao" onClick={aoFechar}>
            Cancelar
          </button>
          <button type="submit" form="form-interacao" className="botao primario">
            {interacao ? 'Salvar alterações' : 'Registrar'}
          </button>
        </>
      }
    >
      <form id="form-interacao" className="formulario" onSubmit={salvar} noValidate>
        <Campo rotulo="Cliente" erro={erros.cliente} ajuda="Obrigatório.">
          <select aria-required="true" value={cliente} onChange={(e) => setCliente(e.target.value)} disabled={!!clienteId || !!interacao}>
            <option value="">Escolha…</option>
            {clientes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nome}
              </option>
            ))}
          </select>
        </Campo>
        <Campo rotulo="Tipo de registro" ajuda="Obrigatório.">
          <select aria-required="true" value={tipo} onChange={(e) => setTipo(e.target.value as Interacao['tipo'])}>
            <option value="contato">Contato com o cliente</option>
            <option value="nota_interna">Nota interna (não conta como contato)</option>
          </select>
        </Campo>
        {tipo === 'contato' && (
          <Campo rotulo="Canal" ajuda="Obrigatório.">
            <select aria-required="true" value={canal} onChange={(e) => setCanal(e.target.value as CanalInteracao)}>
              {opcoes(CANAIS).map(([v, r]) => (
                <option key={v} value={v}>
                  {r}
                </option>
              ))}
            </select>
          </Campo>
        )}
        <div className="linha formulario-linha-inicio">
          <Campo rotulo={tipo === 'nota_interna' ? 'Data da nota' : 'Data em que ocorreu'} erro={erros.data} ajuda="Obrigatório.">
            <input aria-required="true" type="date" value={data} onChange={(e) => setData(e.target.value)} />
          </Campo>
          <Campo rotulo="Hora" erro={erros.hora} ajuda="Obrigatório.">
            <input aria-required="true" type="time" value={hora} onChange={(e) => setHora(e.target.value)} />
          </Campo>
        </div>
        <Campo rotulo="Assunto" erro={erros.assunto} className="inteiro" ajuda="Obrigatório.">
          <input aria-required="true" value={assunto} onChange={(e) => setAssunto(e.target.value)} autoComplete="off" />
        </Campo>
        <Campo rotulo="Resumo" erro={erros.resumo} className="inteiro" ajuda="Obrigatório.">
          <textarea aria-required="true" value={resumo} onChange={(e) => setResumo(e.target.value)} rows={4} />
        </Campo>
        {tipo === 'contato' && (
          <Campo rotulo="Participantes" ajuda="Separe por vírgula." className="inteiro">
            <input value={participantes} onChange={(e) => setParticipantes(e.target.value)} autoComplete="off" />
          </Campo>
        )}
        <Campo rotulo="Decisões">
          <textarea value={decisoes} onChange={(e) => setDecisoes(e.target.value)} rows={2} />
        </Campo>
        <Campo rotulo="Próximo passo combinado">
          <textarea value={proximoPasso} onChange={(e) => setProximoPasso(e.target.value)} rows={2} />
        </Campo>
        <Campo rotulo="Vínculo (opcional)">
          <SeletorVinculo db={db} clienteId={cliente || null} tipos={['meta', 'divida', 'imovel', 'oportunidade']} valor={vinculo} aoMudar={setVinculo} />
        </Campo>
        {!interacao && (
          <label className="campo-check formulario-check-final">
            <input type="checkbox" checked={colado} onChange={(e) => setColado(e.target.checked)} />
            Texto colado de outra fonte (ex.: mensagem copiada)
          </label>
        )}
        <div className="inteiro">
          {noFuturo && <Aviso>A data informada está no futuro. Conversas registradas aqui devem ter ocorrido.</Aviso>}
          <p className="ajuda">
            A data da conversa é separada da data de registro: uma conversa antiga cadastrada hoje não aparece como contato de hoje.
            O histórico é digitado ou colado pelo consultor; não é sincronizado com WhatsApp ou e-mail.
          </p>
        </div>
      </form>
    </Modal>
  )
}
