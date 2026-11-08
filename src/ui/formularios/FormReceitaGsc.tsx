import { useState, type SubmitEvent } from 'react'
import { hojeLocal, novoId, parseValorDigitado, type Comissao, type ContratoFee, type GscDatabase, type ProdutoComissao, type StatusComissao } from '../../domain'
import { salvarRegistro, useDb, useStore } from '../../store'
import { Campo, Modal } from '../componentes'
import { focarPrimeiroErro } from '../foco'
import { clientesAtivosNaLista, textoOuNull } from '../consultas'
import { centavosParaCampo } from '../formato'
import { PRODUTOS_COMISSAO, STATUS_COMISSAO, opcoes } from '../rotulos'

/** Ativos + o cliente já gravado no registro (mesmo arquivado), para editar sem perder o vínculo. */
function opcoesCliente(db: GscDatabase, atual: string) {
  const lista = clientesAtivosNaLista(db)
  const gravado = atual && !lista.some((c) => c.id === atual) ? db.clientes.find((c) => c.id === atual) : undefined
  return gravado ? [...lista, { ...gravado, nome: `${gravado.nome} (arquivado)` }] : lista
}

function Rodape({ form, rotulo, aoFechar }: { form: string; rotulo: string; aoFechar: () => void }) {
  return (
    <>
      <button type="button" className="botao" onClick={aoFechar}>
        Cancelar
      </button>
      <button type="submit" form={form} className="botao primario">
        {rotulo}
      </button>
    </>
  )
}

/** Contrato de fee fixo mensal da GSC com um cliente. */
export function FormContratoFee({ contrato, aoFechar }: { contrato: ContratoFee | null; aoFechar: () => void }) {
  const db = useDb()
  const store = useStore()
  const [cliente, setCliente] = useState(contrato?.clienteId ?? '')
  const [valor, setValor] = useState(centavosParaCampo(contrato?.valorMensal ?? null))
  const [inicio, setInicio] = useState(contrato?.inicio ?? hojeLocal())
  const [fim, setFim] = useState(contrato?.fim ?? '')
  const [dia, setDia] = useState(contrato?.diaVencimento?.toString() ?? '')
  const [obs, setObs] = useState(contrato?.observacoes ?? '')
  const [erros, setErros] = useState<Record<string, string>>({})

  function salvar(ev: SubmitEvent<HTMLFormElement>) {
    ev.preventDefault()
    const form = ev.currentTarget
    const falhar = (campo: string, mensagem: string) => {
      setErros({ [campo]: mensagem })
      requestAnimationFrame(() => focarPrimeiroErro(form))
    }
    if (!cliente) return falhar('cliente', 'Escolha o cliente.')
    const r = parseValorDigitado(valor)
    if (!r.ok) return falhar('valor', `Fee por mês: ${r.erro}`)
    if (r.valor <= 0) return falhar('valor', 'Fee por mês: informe um valor maior que zero.')
    if (!inicio) return falhar('inicio', 'Informe o início do contrato.')
    if (fim && fim < inicio) return falhar('fim', 'O fim do contrato não pode ser antes do início.')
    const diaNum = dia.trim() ? Number(dia) : null
    if (diaNum !== null && (!Number.isInteger(diaNum) || diaNum < 1 || diaNum > 31)) return falhar('dia', 'Dia de vencimento: use um número de 1 a 31.')
    const reg: ContratoFee = {
      id: contrato?.id ?? novoId('fee'),
      criadoEm: contrato?.criadoEm ?? '',
      atualizadoEm: contrato?.atualizadoEm ?? '',
      clienteId: cliente,
      valorMensal: r.valor,
      inicio,
      fim: fim || null,
      diaVencimento: diaNum,
      observacoes: textoOuNull(obs),
    }
    store.executar((b, ctx) => salvarRegistro(b, 'contratosFee', reg, ctx))
    aoFechar()
  }

  return (
    <Modal
      titulo={contrato ? 'Editar contrato de fee' : 'Novo contrato de fee'}
      aberto
      aoFechar={aoFechar}
      rodape={<Rodape form="form-contrato-fee" rotulo="Salvar contrato" aoFechar={aoFechar} />}
    >
      <form id="form-contrato-fee" className="formulario" onSubmit={salvar} noValidate>
        <Campo rotulo="Cliente" ajuda="Obrigatório." erro={erros.cliente}>
          <select aria-required="true" value={cliente} onChange={(e) => setCliente(e.target.value)} disabled={!!contrato}>
            <option value="">Escolha…</option>
            {opcoesCliente(db, cliente).map((c) => (
              <option key={c.id} value={c.id}>
                {c.nome}
              </option>
            ))}
          </select>
        </Campo>
        <Campo rotulo="Fee fixo (R$ por mês)" ajuda="Obrigatório." erro={erros.valor}>
          <input aria-required="true" inputMode="decimal" value={valor} onChange={(e) => setValor(e.target.value)} placeholder="Ex.: 800,00" autoComplete="off" />
        </Campo>
        <Campo rotulo="Início" ajuda="Obrigatório." erro={erros.inicio}>
          <input aria-required="true" type="date" value={inicio} onChange={(e) => setInicio(e.target.value)} />
        </Campo>
        <Campo rotulo="Fim (vazio = em vigor)" erro={erros.fim}>
          <input type="date" value={fim} onChange={(e) => setFim(e.target.value)} />
        </Campo>
        <Campo rotulo="Dia de vencimento (opcional)" erro={erros.dia}>
          <input inputMode="numeric" value={dia} onChange={(e) => setDia(e.target.value)} placeholder="1 a 31" autoComplete="off" />
        </Campo>
        <Campo rotulo="Observações" className="inteiro">
          <input value={obs} onChange={(e) => setObs(e.target.value)} autoComplete="off" />
        </Campo>
        <p className="ajuda inteiro">O fee entra no mês inteiro em que o contrato estiver vigente, sem rateio por dias. É valor contratado, não confirmação de recebimento.</p>
      </form>
    </Modal>
  )
}

/** Comissão de cross-sell (crédito, consórcio, seguro, câmbio) recebida ou prevista pela GSC. */
export function FormComissao({ comissao, aoFechar }: { comissao: Comissao | null; aoFechar: () => void }) {
  const db = useDb()
  const store = useStore()
  const [cliente, setCliente] = useState(comissao?.clienteId ?? '')
  const [produto, setProduto] = useState<ProdutoComissao>(comissao?.produto ?? 'credito')
  const [parceiro, setParceiro] = useState(comissao?.parceiro ?? '')
  const [descricao, setDescricao] = useState(comissao?.descricao ?? '')
  const [valor, setValor] = useState(centavosParaCampo(comissao?.valor ?? null))
  const [data, setData] = useState(comissao?.data ?? hojeLocal())
  const [status, setStatus] = useState<StatusComissao>(comissao?.status ?? 'recebida')
  const [obs, setObs] = useState(comissao?.observacoes ?? '')
  const [erros, setErros] = useState<Record<string, string>>({})

  function salvar(ev: SubmitEvent<HTMLFormElement>) {
    ev.preventDefault()
    const form = ev.currentTarget
    const falhar = (campo: string, mensagem: string) => {
      setErros({ [campo]: mensagem })
      requestAnimationFrame(() => focarPrimeiroErro(form))
    }
    if (!descricao.trim()) return falhar('descricao', 'Descreva a operação (ex.: consórcio imobiliário, seguro de vida).')
    const r = parseValorDigitado(valor)
    if (!r.ok) return falhar('valor', `Comissão: ${r.erro}`)
    if (r.valor <= 0) return falhar('valor', 'Comissão: informe um valor maior que zero.')
    if (!data) return falhar('data', 'Informe a data.')
    const reg: Comissao = {
      id: comissao?.id ?? novoId('com'),
      criadoEm: comissao?.criadoEm ?? '',
      atualizadoEm: comissao?.atualizadoEm ?? '',
      clienteId: cliente || null,
      produto,
      parceiro: textoOuNull(parceiro),
      descricao: descricao.trim(),
      valor: r.valor,
      data,
      status,
      observacoes: textoOuNull(obs),
    }
    store.executar((b, ctx) => salvarRegistro(b, 'comissoes', reg, ctx))
    aoFechar()
  }

  return (
    <Modal
      titulo={comissao ? 'Editar comissão' : 'Registrar comissão'}
      aberto
      aoFechar={aoFechar}
      rodape={<Rodape form="form-comissao" rotulo="Salvar comissão" aoFechar={aoFechar} />}
    >
      <form id="form-comissao" className="formulario" onSubmit={salvar} noValidate>
        <Campo rotulo="Produto" ajuda="Obrigatório.">
          <select aria-required="true" value={produto} onChange={(e) => setProduto(e.target.value as ProdutoComissao)}>
            {opcoes(PRODUTOS_COMISSAO).map(([v, r]) => (
              <option key={v} value={v}>
                {r}
              </option>
            ))}
          </select>
        </Campo>
        <Campo rotulo="Situação" ajuda="Obrigatório.">
          <select aria-required="true" value={status} onChange={(e) => setStatus(e.target.value as StatusComissao)}>
            {opcoes(STATUS_COMISSAO).map(([v, r]) => (
              <option key={v} value={v}>
                {r}
              </option>
            ))}
          </select>
        </Campo>
        <Campo rotulo="Descrição da operação" className="inteiro" ajuda="Obrigatório." erro={erros.descricao}>
          <input aria-required="true" value={descricao} onChange={(e) => setDescricao(e.target.value)} autoComplete="off" />
        </Campo>
        <Campo rotulo="Comissão da GSC (R$, total desta operação)" ajuda="Obrigatório. Só a comissão. O valor do crédito, da carta ou do câmbio não é receita da GSC." erro={erros.valor}>
          <input aria-required="true" inputMode="decimal" value={valor} onChange={(e) => setValor(e.target.value)} placeholder="Ex.: 1.200,00" autoComplete="off" />
        </Campo>
        <Campo rotulo={status === 'prevista' ? 'Data prevista' : 'Data do recebimento'} ajuda="Obrigatório." erro={erros.data}>
          <input aria-required="true" type="date" value={data} onChange={(e) => setData(e.target.value)} />
        </Campo>
        <Campo rotulo="Cliente (opcional)" erro={erros.cliente}>
          <select value={cliente} onChange={(e) => setCliente(e.target.value)}>
            <option value="">Sem cliente vinculado</option>
            {opcoesCliente(db, cliente).map((c) => (
              <option key={c.id} value={c.id}>
                {c.nome}
              </option>
            ))}
          </select>
        </Campo>
        <Campo rotulo="Parceiro (banco, administradora, seguradora)">
          <input value={parceiro} onChange={(e) => setParceiro(e.target.value)} autoComplete="off" />
        </Campo>
        <Campo rotulo="Observações" className="inteiro">
          <input value={obs} onChange={(e) => setObs(e.target.value)} autoComplete="off" />
        </Campo>
      </form>
    </Modal>
  )
}
