import { useMemo, useState, type SubmitEvent } from 'react'
import type { Cliente, FocoAtendimento, Id, Interesse, StatusCliente } from '../../domain'
import { sugerirDuplicatas } from '../../crm'
import { criarCliente, editarCliente, useDb, useStore } from '../../store'
import { Aviso, Campo, Modal } from '../componentes'
import { focarPrimeiroErro } from '../foco'
import { listaDeTexto, textoOuNull } from '../consultas'
import { FOCOS, INTERESSES, STATUS_CLIENTE, opcoes } from '../rotulos'

export function FormCliente({
  aberto,
  aoFechar,
  cliente,
  aoSalvar,
}: {
  aberto: boolean
  aoFechar: () => void
  cliente?: Cliente | null
  aoSalvar?: (id: Id) => void
}) {
  return aberto ? <ConteudoFormCliente aoFechar={aoFechar} cliente={cliente} aoSalvar={aoSalvar} /> : null
}

function inteiroOuNull(texto: string): number | null {
  const n = Number(texto)
  return texto.trim() && Number.isInteger(n) && n > 0 ? n : null
}

function ConteudoFormCliente({ aoFechar, cliente, aoSalvar }: { aoFechar: () => void; cliente?: Cliente | null; aoSalvar?: (id: Id) => void }) {
  const db = useDb()
  const store = useStore()
  const [nome, setNome] = useState(cliente?.nome ?? '')
  const [nomePreferido, setNomePreferido] = useState(cliente?.nomePreferido ?? '')
  const [telefone, setTelefone] = useState(cliente?.telefone ?? '')
  const [email, setEmail] = useState(cliente?.email ?? '')
  const [cidade, setCidade] = useState(cliente?.cidade ?? '')
  const [origem, setOrigem] = useState(cliente?.origem ?? '')
  const [indicadoPor, setIndicadoPor] = useState(cliente?.indicadoPor ?? '')
  const [responsavel, setResponsavel] = useState(cliente?.responsavelId ?? db.config.usuarioAtualId)
  const [status, setStatus] = useState<StatusCliente>(cliente?.status ?? 'potencial')
  const [interesses, setInteresses] = useState<Interesse[]>(cliente?.interesses ?? [])
  const [focos, setFocos] = useState<FocoAtendimento[]>(cliente?.focos ?? [])
  const [etiquetas, setEtiquetas] = useState(cliente?.etiquetas.join(', ') ?? '')
  const [observacoes, setObservacoes] = useState(cliente?.observacoes ?? '')
  const [familia, setFamilia] = useState(cliente?.familiaId ?? '')
  const [periodicidade, setPeriodicidade] = useState(cliente?.periodicidadeContatoDias ? String(cliente.periodicidadeContatoDias) : '')
  const [metaReserva, setMetaReserva] = useState(cliente?.metaReservaMeses ? String(cliente.metaReservaMeses) : '')
  const [erros, setErros] = useState<Record<string, string>>({})

  const duplicatas = useMemo(
    () => sugerirDuplicatas(db, { id: cliente?.id ?? null, telefone: telefone || null, email: email || null }),
    [db, cliente?.id, telefone, email],
  )

  function alternar<T>(lista: T[], valor: T, set: (l: T[]) => void) {
    set(lista.includes(valor) ? lista.filter((v) => v !== valor) : [...lista, valor])
  }

  function salvar(ev: SubmitEvent<HTMLFormElement>) {
    ev.preventDefault()
    const form = ev.currentTarget
    const falhar = (campo: string, mensagem: string) => {
      setErros({ [campo]: mensagem })
      requestAnimationFrame(() => focarPrimeiroErro(form))
    }
    if (!nome.trim()) return falhar('nome', 'Informe o nome.')
    if (email.trim() && !email.includes('@')) return falhar('email', 'Confira o e-mail.')
    setErros({})
    const dados = {
      nome: nome.trim(),
      nomePreferido: textoOuNull(nomePreferido),
      telefone: textoOuNull(telefone),
      email: textoOuNull(email),
      cidade: textoOuNull(cidade),
      origem: textoOuNull(origem),
      indicadoPor: textoOuNull(indicadoPor),
      responsavelId: responsavel,
      status,
      interesses,
      focos,
      etiquetas: listaDeTexto(etiquetas),
      observacoes: textoOuNull(observacoes),
      familiaId: familia || null,
      periodicidadeContatoDias: inteiroOuNull(periodicidade),
      metaReservaMeses: inteiroOuNull(metaReserva),
    }
    let id: Id = cliente?.id ?? ''
    store.executar((base, ctx) => {
      if (cliente) return editarCliente(base, cliente.id, dados, ctx)
      const r = criarCliente(base, dados, ctx)
      id = r.id
      return r.db
    })
    aoSalvar?.(id)
    aoFechar()
  }

  return (
    <Modal
      titulo={cliente ? 'Editar cadastro' : 'Novo cadastro'}
      aberto
      aoFechar={aoFechar}
      largo
      rodape={
        <>
          <button type="button" className="botao" onClick={aoFechar}>
            Cancelar
          </button>
          <button type="submit" form="form-cliente" className="botao primario">
            {cliente ? 'Salvar cadastro' : 'Cadastrar'}
          </button>
        </>
      }
    >
      <form id="form-cliente" className="formulario tres" onSubmit={salvar} noValidate>
        <Campo rotulo="Nome" ajuda="Obrigatório." erro={erros.nome}>
          <input aria-required="true" value={nome} onChange={(e) => setNome(e.target.value)} autoComplete="off" name="nome-cliente" />
        </Campo>
        <Campo rotulo="Nome preferido">
          <input value={nomePreferido} onChange={(e) => setNomePreferido(e.target.value)} autoComplete="off" />
        </Campo>
        <Campo rotulo="Status do relacionamento" ajuda="Obrigatório.">
          <select aria-required="true" value={status} onChange={(e) => setStatus(e.target.value as StatusCliente)}>
            {opcoes(STATUS_CLIENTE).map(([v, r]) => (
              <option key={v} value={v}>
                {r}
              </option>
            ))}
          </select>
        </Campo>
        <Campo rotulo="Telefone">
          <input type="tel" inputMode="tel" value={telefone} onChange={(e) => setTelefone(e.target.value)} autoComplete="off" />
        </Campo>
        <Campo rotulo="E-mail" erro={erros.email}>
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="off" spellCheck={false} />
        </Campo>
        <Campo rotulo="Cidade">
          <input value={cidade} onChange={(e) => setCidade(e.target.value)} autoComplete="off" />
        </Campo>
        <Campo rotulo="Origem do contato">
          <input value={origem} onChange={(e) => setOrigem(e.target.value)} placeholder="Ex.: indicação, evento…" autoComplete="off" />
        </Campo>
        <Campo rotulo="Indicado por">
          <input value={indicadoPor} onChange={(e) => setIndicadoPor(e.target.value)} autoComplete="off" />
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
        <Campo rotulo="Família ou empresa">
          <select value={familia} onChange={(e) => setFamilia(e.target.value)}>
            <option value="">Nenhuma</option>
            {db.familias.map((f) => (
              <option key={f.id} value={f.id}>
                {f.nome}
              </option>
            ))}
          </select>
        </Campo>
        <Campo rotulo="Periodicidade de contato (dias)" ajuda={`Vazio: usa o padrão de ${db.config.periodicidadePadraoDias} dias.`}>
          <input type="number" min={1} value={periodicidade} onChange={(e) => setPeriodicidade(e.target.value)} />
        </Campo>
        <Campo rotulo="Meta de reserva (meses de despesas essenciais)" ajuda="Definida com o cliente; não há número fixo.">
          <input type="number" min={1} value={metaReserva} onChange={(e) => setMetaReserva(e.target.value)} />
        </Campo>
        <fieldset className="inteiro formulario-grupo">
          <legend className="pequeno suave">Interesses</legend>
          <div className="linha">
            {opcoes(INTERESSES).map(([v, r]) => (
              <label key={v} className="campo-check">
                <input type="checkbox" checked={interesses.includes(v)} onChange={() => alternar(interesses, v, setInteresses)} />
                {r}
              </label>
            ))}
          </div>
        </fieldset>
        <fieldset className="inteiro formulario-grupo">
          <legend className="pequeno suave">Foco do atendimento (pode ser mais de um)</legend>
          <div className="linha">
            {opcoes(FOCOS).map(([v, r]) => (
              <label key={v} className="campo-check">
                <input type="checkbox" checked={focos.includes(v)} onChange={() => alternar(focos, v, setFocos)} />
                {r}
              </label>
            ))}
          </div>
        </fieldset>
        <Campo rotulo="Etiquetas" ajuda="Separe por vírgula." className="inteiro">
          <input value={etiquetas} onChange={(e) => setEtiquetas(e.target.value)} autoComplete="off" />
        </Campo>
        <Campo rotulo="Observações" className="inteiro">
          <textarea value={observacoes} onChange={(e) => setObservacoes(e.target.value)} rows={2} />
        </Campo>
        {duplicatas.length > 0 && (
          <div className="inteiro">
            <Aviso>
              <strong>Possível duplicata:</strong>{' '}
              {duplicatas.map((d) => `${d.cliente.nome} (mesmo ${d.motivos.map((m) => (m === 'email' ? 'e-mail' : 'telefone')).join(' e ')})`).join('; ')}.
              Pessoas da mesma família podem compartilhar um contato; nada será mesclado automaticamente.
            </Aviso>
          </div>
        )}
        <p className="ajuda inteiro">CPF, renda e patrimônio não são exigidos para cadastrar um contato inicial.</p>
      </form>
    </Modal>
  )
}
