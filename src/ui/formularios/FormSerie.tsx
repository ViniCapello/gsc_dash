import { useState, type SubmitEvent } from 'react'
import { dataLocalDe, ehMesValido, hojeLocal, listarMeses, mesDe, somarMesesChave, type Id, type TipoEvento } from '../../domain'
import { horarioDaOcorrencia } from '../../crm'
import { criarSerieRecorrente, useDb, useStore } from '../../store'
import { Campo, Modal } from '../componentes'
import { focarPrimeiroErro } from '../foco'
import { clientesAtivosNaLista, textoOuNull } from '../consultas'
import { formatarData, formatarHora } from '../formato'

export function FormSerie({
  aberto,
  aoFechar,
  clienteId,
}: {
  aberto: boolean
  aoFechar: () => void
  clienteId?: Id | null
}) {
  return aberto ? <ConteudoFormSerie aberto={aberto} aoFechar={aoFechar} clienteId={clienteId} /> : null
}

function ConteudoFormSerie({ aberto, aoFechar, clienteId }: { aberto: boolean; aoFechar: () => void; clienteId?: Id | null }) {
  const db = useDb()
  const store = useStore()
  const mesAtual = mesDe(hojeLocal())
  const [titulo, setTitulo] = useState('Revisão mensal')
  const [cliente, setCliente] = useState<string>(clienteId ?? '')
  const [responsavel, setResponsavel] = useState<string>(db.config.usuarioAtualId)
  const [dia, setDia] = useState('10')
  const [hora, setHora] = useState('10:00')
  const [duracao, setDuracao] = useState('60')
  const [mesInicio, setMesInicio] = useState(mesAtual)
  const [mesFim, setMesFim] = useState(somarMesesChave(mesAtual, 5))
  const [local, setLocal] = useState('')
  const [link, setLink] = useState('')
  const [erros, setErros] = useState<Record<string, string>>({})

  const diaNum = Number(dia)
  const duracaoNum = Number(duracao)
  const valido =
    Number.isInteger(diaNum) && diaNum >= 1 && diaNum <= 31 && /^\d{2}:\d{2}$/.test(hora) &&
    Number.isInteger(duracaoNum) && duracaoNum > 0 && ehMesValido(mesInicio) && ehMesValido(mesFim) && mesFim >= mesInicio
  const meses = valido ? listarMeses(mesInicio, mesFim) : []
  const previa = meses.slice(0, 24).map((m) => ({ mes: m, ...horarioDaOcorrencia({ diaDoMes: diaNum, horaInicio: hora, duracaoMinutos: duracaoNum }, m) }))

  function salvar(ev: SubmitEvent<HTMLFormElement>) {
    ev.preventDefault()
    const form = ev.currentTarget
    const falhar = (campo: string, mensagem: string) => {
      setErros({ [campo]: mensagem })
      requestAnimationFrame(() => focarPrimeiroErro(form))
    }
    if (!titulo.trim()) return falhar('titulo', 'Informe o título.')
    if (!cliente) return falhar('cliente', 'Escolha o cliente da série de revisões.')
    if (!valido) {
      const campo = !Number.isInteger(diaNum) || diaNum < 1 || diaNum > 31 ? 'dia'
        : !/^\d{2}:\d{2}$/.test(hora) ? 'hora'
          : !Number.isInteger(duracaoNum) || duracaoNum <= 0 ? 'duracao'
            : !ehMesValido(mesInicio) ? 'mesInicio' : 'mesFim'
      return falhar(campo, 'Confira dia (1 a 31), horário, duração e período (o fim não pode ser antes do início).')
    }
    if (meses.length > 36) return falhar('mesFim', 'Use um período de até 36 meses.')
    setErros({})
    store.executar(
      (base, ctx) =>
        criarSerieRecorrente(
          base,
          {
            titulo: titulo.trim(),
            tipo: 'reuniao' as TipoEvento,
            clienteId: cliente,
            responsavelId: responsavel,
            diaDoMes: diaNum,
            horaInicio: hora,
            duracaoMinutos: duracaoNum,
            mesInicio,
            mesFim,
            local: textoOuNull(local),
            link: textoOuNull(link),
            assunto: 'Revisão mensal do plano',
          },
          ctx,
        ).db,
    )
    aoFechar()
  }

  return (
    <Modal
      titulo="Criar série mensal de revisões"
      aberto={aberto}
      aoFechar={aoFechar}
      largo
      rodape={
        <>
          <button type="button" className="botao" onClick={aoFechar}>
            Cancelar
          </button>
          <button type="submit" form="form-serie" className="botao primario">
            Criar série
          </button>
        </>
      }
    >
      <form id="form-serie" className="formulario tres" onSubmit={salvar} noValidate>
        <Campo rotulo="Título" className="inteiro" ajuda="Obrigatório." erro={erros.titulo}>
          <input aria-required="true" value={titulo} onChange={(e) => setTitulo(e.target.value)} autoComplete="off" />
        </Campo>
        <Campo rotulo="Cliente" ajuda="Obrigatório." erro={erros.cliente}>
          <select aria-required="true" value={cliente} onChange={(e) => setCliente(e.target.value)} disabled={!!clienteId}>
            <option value="">Escolha…</option>
            {clientesAtivosNaLista(db).map((c) => (
              <option key={c.id} value={c.id}>
                {c.nome}
              </option>
            ))}
          </select>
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
        <Campo rotulo="Dia do mês" ajuda="Obrigatório. 29, 30 ou 31: nos meses curtos usa o último dia válido." erro={erros.dia}>
          <input aria-required="true" type="number" min={1} max={31} value={dia} onChange={(e) => setDia(e.target.value)} />
        </Campo>
        <Campo rotulo="Horário" ajuda="Obrigatório." erro={erros.hora}>
          <input aria-required="true" type="time" value={hora} onChange={(e) => setHora(e.target.value)} />
        </Campo>
        <Campo rotulo="Duração (minutos)" ajuda="Obrigatório." erro={erros.duracao}>
          <input aria-required="true" type="number" min={15} step={15} value={duracao} onChange={(e) => setDuracao(e.target.value)} />
        </Campo>
        <Campo rotulo="Primeiro mês" ajuda="Obrigatório." erro={erros.mesInicio}>
          <input aria-required="true" type="month" value={mesInicio} onChange={(e) => setMesInicio(e.target.value)} />
        </Campo>
        <Campo rotulo="Último mês" ajuda="Obrigatório." erro={erros.mesFim}>
          <input aria-required="true" type="month" value={mesFim} onChange={(e) => setMesFim(e.target.value)} />
        </Campo>
        <Campo rotulo="Local">
          <input value={local} onChange={(e) => setLocal(e.target.value)} autoComplete="off" />
        </Campo>
        <Campo rotulo="Link">
          <input type="url" value={link} onChange={(e) => setLink(e.target.value)} autoComplete="off" spellCheck={false} />
        </Campo>
        <div className="inteiro">
          <p className="pequeno forte">Prévia das ocorrências ({meses.length})</p>
          {previa.length === 0 ? (
            <p className="pequeno suave">Preencha os campos para ver as datas.</p>
          ) : (
            <p className="pequeno">
              {previa.map((p) => `${formatarData(dataLocalDe(p.inicio))} ${formatarHora(p.inicio)}`).join(', ')}
            </p>
          )}
          <p className="ajuda">
            Cada ocorrência é criada uma única vez, com identificador da série e do mês. Reabrir a agenda não cria cópias.
          </p>
        </div>
      </form>
    </Modal>
  )
}
