import { useState, type SubmitEvent } from 'react'
import { hojeLocal, parseValorDigitado, type EtapaFunil, type Id, type Oportunidade } from '../../domain'
import { criarOportunidade, editarOportunidade, useDb, useStore } from '../../store'
import { Campo, Modal } from '../componentes'
import { focarPrimeiroErro } from '../foco'
import { clientesAtivosNaLista, textoOuNull } from '../consultas'
import { centavosParaCampo } from '../formato'
import { ETAPAS_FUNIL, opcoes } from '../rotulos'

export function FormOportunidade({
  aberto,
  aoFechar,
  clienteId,
  oportunidade,
}: {
  aberto: boolean
  aoFechar: () => void
  clienteId?: Id | null
  oportunidade?: Oportunidade | null
}) {
  return aberto ? <ConteudoFormOportunidade aoFechar={aoFechar} clienteId={clienteId} oportunidade={oportunidade} /> : null
}

function ConteudoFormOportunidade({
  aoFechar,
  clienteId,
  oportunidade,
}: {
  aoFechar: () => void
  clienteId?: Id | null
  oportunidade?: Oportunidade | null
}) {
  const db = useDb()
  const store = useStore()
  const [cliente, setCliente] = useState(oportunidade?.clienteId ?? clienteId ?? '')
  const [servico, setServico] = useState(oportunidade?.servico ?? '')
  const [responsavel, setResponsavel] = useState(oportunidade?.responsavelId ?? db.config.usuarioAtualId)
  const [etapa, setEtapa] = useState<EtapaFunil>(oportunidade?.etapa ?? 'novo_contato')
  const [abertaEm, setAbertaEm] = useState(oportunidade?.abertaEm ?? hojeLocal())
  const [previsao, setPrevisao] = useState(oportunidade?.previsaoFechamento ?? '')
  const [proximoPasso, setProximoPasso] = useState(oportunidade?.proximoPasso ?? '')
  const [motivoPerda, setMotivoPerda] = useState(oportunidade?.motivoPerda ?? '')
  const [valor, setValor] = useState(centavosParaCampo(oportunidade?.valorProposta ?? null))
  const [erros, setErros] = useState<Record<string, string>>({})

  function salvar(ev: SubmitEvent<HTMLFormElement>) {
    ev.preventDefault()
    const form = ev.currentTarget
    const falhar = (campo: string, mensagem: string) => {
      setErros({ [campo]: mensagem })
      requestAnimationFrame(() => focarPrimeiroErro(form))
    }
    if (!cliente) return falhar('cliente', 'Escolha o cadastro (cliente ou potencial cliente).')
    if (!servico.trim()) return falhar('servico', 'Informe o serviço de interesse.')
    let valorProposta: number | null = null
    if (valor.trim()) {
      const r = parseValorDigitado(valor)
      if (!r.ok) return falhar('valor', `Valor da proposta: ${r.erro}`)
      valorProposta = r.valor
    }
    setErros({})
    const dados = {
      clienteId: cliente,
      servico: servico.trim(),
      responsavelId: responsavel,
      etapa,
      abertaEm,
      previsaoFechamento: previsao || null,
      proximoPasso: textoOuNull(proximoPasso),
      motivoPerda: etapa === 'perdido' ? textoOuNull(motivoPerda) : null,
      valorProposta,
    }
    store.executar((base, ctx) =>
      oportunidade ? editarOportunidade(base, oportunidade.id, dados, ctx) : criarOportunidade(base, dados, ctx).db,
    )
    aoFechar()
  }

  return (
    <Modal
      titulo={oportunidade ? 'Editar oportunidade' : 'Nova oportunidade'}
      aberto
      aoFechar={aoFechar}
      rodape={
        <>
          <button type="button" className="botao" onClick={aoFechar}>
            Cancelar
          </button>
          <button type="submit" form="form-oportunidade" className="botao primario">
            Salvar oportunidade
          </button>
        </>
      }
    >
      <form id="form-oportunidade" className="formulario" onSubmit={salvar} noValidate>
        <Campo rotulo="Cadastro" ajuda="Obrigatório." erro={erros.cliente}>
          <select aria-required="true" value={cliente} onChange={(e) => setCliente(e.target.value)} disabled={!!clienteId || !!oportunidade}>
            <option value="">Escolha…</option>
            {clientesAtivosNaLista(db).map((c) => (
              <option key={c.id} value={c.id}>
                {c.nome}
              </option>
            ))}
          </select>
        </Campo>
        <Campo rotulo="Serviço de interesse" ajuda="Obrigatório." erro={erros.servico}>
          <input aria-required="true" value={servico} onChange={(e) => setServico(e.target.value)} autoComplete="off" />
        </Campo>
        <Campo rotulo="Responsável" ajuda="Obrigatório.">
          <select aria-required="true" value={responsavel} onChange={(e) => setResponsavel(e.target.value)}>
            {db.responsaveis.map((r) => (
              <option key={r.id} value={r.id}>
                {r.nome}
              </option>
            ))}
          </select>
        </Campo>
        <Campo rotulo="Etapa" ajuda="Obrigatório.">
          <select aria-required="true" value={etapa} onChange={(e) => setEtapa(e.target.value as EtapaFunil)}>
            {opcoes(ETAPAS_FUNIL).map(([v, r]) => (
              <option key={v} value={v}>
                {r}
              </option>
            ))}
          </select>
        </Campo>
        <Campo rotulo="Aberta em" ajuda="Obrigatório.">
          <input aria-required="true" type="date" value={abertaEm} onChange={(e) => setAbertaEm(e.target.value)} />
        </Campo>
        <Campo rotulo="Previsão de fechamento">
          <input type="date" value={previsao} onChange={(e) => setPrevisao(e.target.value)} />
        </Campo>
        <Campo rotulo="Próximo passo" className="inteiro">
          <input value={proximoPasso} onChange={(e) => setProximoPasso(e.target.value)} autoComplete="off" />
        </Campo>
        {etapa === 'perdido' && (
          <Campo rotulo="Motivo da perda (se informado)" className="inteiro">
            <input value={motivoPerda} onChange={(e) => setMotivoPerda(e.target.value)} autoComplete="off" />
          </Campo>
        )}
        <Campo rotulo="Honorário da GSC nesta proposta (R$, opcional)" ajuda="Receita da GSC neste negócio, não renda nem patrimônio do cliente." erro={erros.valor}>
          <input inputMode="decimal" value={valor} onChange={(e) => setValor(e.target.value)} placeholder="Ex.: 1.500,00" autoComplete="off" />
        </Campo>
        <p className="ajuda inteiro">Mover a oportunidade no funil não altera dados financeiros nem cria outro cadastro.</p>
      </form>
    </Modal>
  )
}
