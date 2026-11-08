import { Children, cloneElement, createContext, Fragment, isValidElement, useContext, useId, useLayoutEffect, useRef, useState } from 'react'
import type { AriaAttributes, ReactNode } from 'react'
import { createPortal } from 'react-dom'
import type { StatusCalculo } from '../domain'
import { formatarData, formatarMoeda } from './formato'
import { usePreferencias } from './preferencias'
import { Icone } from './icones'
import { AjudaInformacao } from './AjudaInformacao'
import { elementosFocaveis } from './foco'
import { AbasSecao } from './secao'
export { focarPrimeiroErro } from './foco'
export { MenuMais } from './MenuMais'
export type { ItemMenuMais, MenuMaisProps } from './MenuMais'

// ------------------------------------------------------------ Valores

const ContextoValorKpi = createContext<'frente' | 'verso' | null>(null)

export function Dinheiro({ valor, sinal, compacto }: { valor: number | null | undefined; sinal?: boolean; compacto?: boolean }) {
  const { ocultarValores } = usePreferencias()
  const faceKpi = useContext(ContextoValorKpi)
  if (valor === null || valor === undefined || Number.isNaN(valor)) {
    return <span className="suave" title="Não disponível">—</span>
  }
  const texto = formatarMoeda(valor, { ocultar: ocultarValores, sinal, compacto: faceKpi === 'verso' ? false : compacto })
  return (
    <span className={ocultarValores ? 'valor-monetario oculto-valor' : 'valor-monetario'}>
      {faceKpi === 'frente' && valor % 100 === 0 ? texto.replace(/,00$/, '') : texto}
    </span>
  )
}

const TEXTO_STATUS: Record<Exclude<StatusCalculo, 'ok'>, string> = {
  parcial: 'Parcial',
  nao_disponivel: 'Não disponível',
  nao_calculavel: 'Não calculável',
}

/** Valor de um indicador calculado, sem converter ausência em zero. */
export function ValorIndicador({ status, valor, sinal }: { status: StatusCalculo; valor: number | null; sinal?: boolean }) {
  if (status === 'nao_disponivel' || status === 'nao_calculavel' || valor === null) {
    return <span className="suave">{status === 'ok' || status === 'parcial' ? 'Não disponível' : TEXTO_STATUS[status]}</span>
  }
  return (
    <>
      <Dinheiro valor={valor} sinal={sinal} />
      {status === 'parcial' && (
        <>
          {' '}
          <Etiqueta tom="alerta">Parcial</Etiqueta>
        </>
      )}
    </>
  )
}

export type TomKpi = 'normal' | 'negativo' | 'positivo' | 'indisponivel' | 'parcial'

export function Kpi({
  rotulo,
  valor,
  nota,
  tom = 'normal',
  natureza,
  ajuda,
  escopo,
}: {
  rotulo: ReactNode
  valor: ReactNode
  nota?: ReactNode
  tom?: TomKpi
  natureza?: TipoNatureza
  ajuda?: ReactNode
  escopo?: string
}) {
  const idRotulo = useId()
  const idVerso = useId()
  const [virado, setVirado] = useState(false)
  const botaoInformacao = useRef<HTMLButtonElement>(null)
  const botaoVoltar = useRef<HTMLButtonElement>(null)
  const estavaVirado = useRef(false)
  const temAjuda = ajuda != null
  const mostrarVerso = temAjuda && virado

  useLayoutEffect(() => {
    if (mostrarVerso) botaoVoltar.current?.focus()
    else if (estavaVirado.current) botaoInformacao.current?.focus()
    estavaVirado.current = mostrarVerso
  }, [mostrarVerso])

  return (
    <div className={`kpi ${tom === 'normal' ? '' : tom} ${mostrarVerso ? 'kpi-virado' : ''}`}
      onKeyDown={(ev) => {
        if (ev.key !== 'Escape' || ev.defaultPrevented || !mostrarVerso) return
        ev.preventDefault()
        ev.stopPropagation()
        setVirado(false)
      }}>
      <div className="kpi-painel">
        <div className={`kpi-face kpi-frente ${temAjuda ? 'kpi-com-ajuda' : ''}`} inert={mostrarVerso} aria-hidden={mostrarVerso}>
          <div className="rotulo">
            <span id={idRotulo}>{rotulo}</span>
          </div>
          {temAjuda && (
            <button ref={botaoInformacao} type="button" className="botao fantasma botao-informacao nao-imprimir"
              aria-labelledby={`${idVerso}-acao ${idRotulo}`} aria-expanded={mostrarVerso} aria-controls={idVerso}
              onClick={() => setVirado(true)}>
              <span id={`${idVerso}-acao`} className="visualmente-oculto">Ver o verso de</span>
              <Icone nome="informacao" />
            </button>
          )}
          <div className="valor"><ContextoValorKpi.Provider value="frente">{valor}</ContextoValorKpi.Provider></div>
          {(natureza || escopo || nota != null) && (
            <div className="nota">
              {natureza && <Natureza tipo={natureza} />}
              {natureza && escopo && ' · '}
              {escopo && <span className="kpi-escopo">{escopo}</span>}
              {(natureza || escopo) && nota != null && ' · '}
              {nota}
            </div>
          )}
        </div>
        {temAjuda && (
          <div id={idVerso} className="kpi-face kpi-verso" inert={!mostrarVerso} aria-hidden={!mostrarVerso}
            role="group" aria-labelledby={`${idVerso}-titulo`}>
            <div id={`${idVerso}-titulo`} className="kpi-verso-titulo"><span className="mini suave">Verso</span><strong>{rotulo}</strong></div>
            <div className="kpi-valor-exato"><ContextoValorKpi.Provider value="verso">{valor}</ContextoValorKpi.Provider></div>
            <div className="kpi-ajuda">{ajuda}</div>
            <div className="kpi-procedencia">
              <span className="mini suave">Procedência:</span>
              {natureza && <Natureza tipo={natureza} />}
              {escopo && <span>{escopo}</span>}
              {nota != null && <div className="kpi-procedencia-nota">{nota}</div>}
              {!natureza && !escopo && nota == null && <span>Não informada</span>}
            </div>
            <button ref={botaoVoltar} type="button" className="botao mini kpi-voltar nao-imprimir" onClick={() => setVirado(false)}>Voltar</button>
          </div>
        )}
      </div>
      {temAjuda && <div className="so-impressao ajuda-impressao">{ajuda}</div>}
    </div>
  )
}

export function tomDoStatus(status: StatusCalculo, valor: number | null, negativoQuandoMenorQueZero = true): TomKpi {
  if (status === 'nao_disponivel' || status === 'nao_calculavel' || valor === null) return 'indisponivel'
  if (negativoQuandoMenorQueZero && valor < 0) return 'negativo'
  if (status === 'parcial') return 'parcial'
  return 'normal'
}

// ------------------------------------------------------------ Etiquetas

export type TipoNatureza = 'realizado' | 'cadastrado' | 'estimativa' | 'projecao'
const TEXTO_NATUREZA: Record<TipoNatureza, string> = {
  realizado: 'Realizado',
  cadastrado: 'Cadastrado',
  estimativa: 'Estimativa',
  projecao: 'Projeção',
}

/** Distingue informação cadastrada, estimativa, projeção e resultado realizado (cor + estilo de borda + texto). */
export function Natureza({ tipo }: { tipo: TipoNatureza }) {
  return <span className={`natureza ${tipo}`}>{TEXTO_NATUREZA[tipo]}</span>
}

export type TomEtiqueta = 'neutro' | 'positivo' | 'negativo' | 'alerta' | 'primaria' | 'projecao' | 'contorno'

export function Etiqueta({ tom = 'neutro', children, titulo }: { tom?: TomEtiqueta; children: ReactNode; titulo?: string }) {
  return (
    <span className={`etiqueta ${tom === 'neutro' ? '' : tom}`} title={titulo}>
      {children}
    </span>
  )
}

export function DataBase({ data, rotulo = 'Data-base' }: { data: string | null | undefined; rotulo?: string }) {
  return (
    <span className="mini suave">
      {rotulo}: {data ? formatarData(data) : 'não informada'}
    </span>
  )
}

// ------------------------------------------------------------ Estrutura

export function Cartao({
  titulo,
  subtitulo,
  acoes,
  children,
  className,
  nivel = 2,
}: {
  titulo?: ReactNode
  subtitulo?: ReactNode
  acoes?: ReactNode
  children?: ReactNode
  className?: string
  nivel?: 2 | 3
}) {
  const Titulo = nivel === 2 ? 'h2' : 'h3'
  return (
    <section className={`cartao ${className ?? ''}`}>
      {(titulo || acoes) && (
        <div className="cartao-cabecalho">
          <div>
            {titulo && <Titulo>{titulo}</Titulo>}
            {subtitulo && <p className="subtitulo">{subtitulo}</p>}
          </div>
          {acoes && <div className="linha nao-imprimir">{acoes}</div>}
        </div>
      )}
      {children}
    </section>
  )
}

export function CabecalhoPagina({ titulo, descricao, acoes, ajuda, contexto }: {
  titulo: ReactNode; descricao?: ReactNode; acoes?: ReactNode; ajuda?: ReactNode; contexto?: ReactNode
}) {
  const idTitulo = useId()
  return (
    <div className="cabecalho-pagina">
      <div>
        <div className="cabecalho-titulo">
          <h1 id={idTitulo}>{titulo}</h1>
          {ajuda != null && <AjudaInformacao rotuloId={idTitulo}>{ajuda}</AjudaInformacao>}
        </div>
        {contexto != null && <div className="cabecalho-contexto">{contexto}</div>}
        {descricao && <p>{descricao}</p>}
      </div>
      {acoes && <div className="linha nao-imprimir">{acoes}</div>}
      <AbasSecao />
    </div>
  )
}

export function Vazio({ titulo, children, acao }: { titulo: ReactNode; children?: ReactNode; acao?: ReactNode }) {
  return (
    <div className="vazio">
      <strong>{titulo}</strong>
      {children && <div className="pequeno">{children}</div>}
      {acao && <div className="mt-pequeno">{acao}</div>}
    </div>
  )
}

export function Aviso({ tom = 'alerta', children }: { tom?: 'alerta' | 'negativo' | 'info' | 'positivo'; children: ReactNode }) {
  const rotulos = { alerta: 'Atenção', negativo: 'Alerta', info: 'Informação', positivo: 'Sucesso' }
  return (
    <div className={`aviso ${tom === 'alerta' ? '' : tom}`} role={tom === 'negativo' ? 'alert' : undefined}>
      <strong className="aviso-rotulo">{rotulos[tom]}</strong>
      <div className="aviso-conteudo">{children}</div>
    </div>
  )
}

export function BarraProgresso({ fracao, rotulo }: { fracao: number | null; rotulo: string }) {
  const f = fracao === null || !Number.isFinite(fracao) ? 0 : Math.max(0, fracao)
  return (
    <div
      className={`barra-progresso ${f > 1 ? 'excedente' : ''}`}
      role="progressbar"
      aria-label={rotulo}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(Math.min(f, 1) * 100)}
    >
      <div style={{ width: `${Math.min(f, 1) * 100}%` }} />
    </div>
  )
}

export interface DefinicaoAba<T extends string> {
  id: T
  rotulo: string
  contagem?: number
  /** Rótulo do grupo; aparece antes da primeira aba de cada grupo. */
  grupo?: string
  /** ID do role="tabpanel" renderizado pelo chamador; padrão: painel-${id}. */
  idPainel?: string
}

export function Abas<T extends string>({
  abas,
  ativa,
  aoMudar,
  rotulo,
  nivel = 'primario',
}: {
  abas: DefinicaoAba<T>[]
  ativa: T
  aoMudar: (id: T) => void
  rotulo: string
  nivel?: 'primario' | 'secundario'
}) {
  const id = useId()
  const lista = useRef<HTMLDivElement>(null)
  return (
    <div ref={lista} className={`abas abas-${nivel}`} role="tablist" aria-label={rotulo}>
      {abas.map((a, i) => (
        <Fragment key={a.id}>
          {a.grupo && a.grupo !== abas[i - 1]?.grupo && (
            <span className="grupo-abas" role="presentation">
              {a.grupo}
            </span>
          )}
          <button type="button" role="tab" id={`${id}-aba-${a.id}`} aria-selected={a.id === ativa}
            aria-controls={a.idPainel ?? `painel-${a.id}`} tabIndex={a.id === ativa || (!abas.some((aba) => aba.id === ativa) && i === 0) ? 0 : -1}
            onClick={() => aoMudar(a.id)}
            onKeyDown={(ev) => {
              if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(ev.key)) return
              ev.preventDefault()
              const indice = ev.key === 'Home' ? 0 : ev.key === 'End' ? abas.length - 1 :
                (i + (ev.key === 'ArrowRight' ? 1 : -1) + abas.length) % abas.length
              const proxima = abas[indice]
              if (!proxima) return
              lista.current?.querySelectorAll<HTMLButtonElement>('[role="tab"]')[indice]?.focus()
              aoMudar(proxima.id)
            }}>
            {a.rotulo}
            {a.contagem !== undefined && a.contagem > 0 && <span className="contagem">{a.contagem}</span>}
          </button>
        </Fragment>
      ))}
    </div>
  )
}

// ------------------------------------------------------------ Formulários

export function Campo({
  rotulo,
  ajuda,
  erro,
  children,
  className,
}: {
  rotulo: ReactNode
  ajuda?: ReactNode
  erro?: string | null
  children: ReactNode
  className?: string
}) {
  const id = useId()
  const idAjuda = `${id}-ajuda`
  const idErro = `${id}-erro`
  const idRotulo = `${id}-rotulo`
  let idControle = `${id}-controle`
  let associado = false
  type PropsControle = {
    id?: string
    children?: ReactNode
    'aria-describedby'?: string
    'aria-labelledby'?: string
    'aria-invalid'?: AriaAttributes['aria-invalid']
  }
  const associar = (filhos: ReactNode): ReactNode => Children.map(filhos, (filho) => {
    if (!isValidElement<PropsControle>(filho) || associado) return filho
    if (filho.type === Fragment) return cloneElement(filho, {}, associar(filho.props.children))
    if (typeof filho.type === 'string' && !['input', 'select', 'textarea'].includes(filho.type)) return filho
    associado = true
    idControle = filho.props.id ?? idControle
    return cloneElement(filho, {
      id: idControle,
      'aria-labelledby': idRotulo,
      'aria-describedby': [filho.props['aria-describedby'], ajuda != null ? idAjuda : null, erro ? idErro : null].filter(Boolean).join(' ') || undefined,
      'aria-invalid': erro ? true : filho.props['aria-invalid'],
    })
  })
  const controles = associar(children)
  return (
    <div className={`campo ${erro ? 'campo-invalido' : ''} ${className ?? ''}`}>
      <label id={idRotulo} htmlFor={idControle} className="rotulo-campo">{rotulo}</label>
      {controles}
      {ajuda != null && <div id={idAjuda} className="mini suave">{ajuda}</div>}
      <div id={idErro} className="erro-campo" role="alert" aria-atomic="true">{erro}</div>
    </div>
  )
}

// ------------------------------------------------------------ Modal

const pilhaModais: HTMLDivElement[] = []
let overflowAnterior = ''

function atualizarPilhaModais() {
  for (const [i, modal] of pilhaModais.entries()) {
    modal.inert = i !== pilhaModais.length - 1
    modal.setAttribute('aria-modal', String(!modal.inert))
    const fundo = modal.parentElement
    if (fundo) fundo.style.zIndex = `calc(var(--camada-modal) + ${i})`
  }
}

export function Modal({
  titulo,
  aberto,
  aoFechar,
  children,
  rodape,
  largo,
}: {
  titulo: ReactNode
  aberto: boolean
  aoFechar: () => void
  children: ReactNode
  rodape?: ReactNode
  largo?: boolean
}) {
  const idTitulo = useId()
  const caixa = useRef<HTMLDivElement>(null)
  const fechar = useRef(aoFechar)
  useLayoutEffect(() => { fechar.current = aoFechar; atualizarPilhaModais() })

  useLayoutEffect(() => {
    const modal = caixa.current
    if (!aberto || !modal) return
    const anterior = document.activeElement
    if (!pilhaModais.length) {
      overflowAnterior = document.body.style.overflow
      document.body.style.overflow = 'hidden'
    }
    pilhaModais.push(modal)
    atualizarPilhaModais()
    const focaveis = elementosFocaveis(modal)
    const primeiro = focaveis.find((el) => el.matches('input, select, textarea, button:not(.fechar-modal)'))
    ;(primeiro ?? focaveis[0] ?? modal).focus()
    const aoTeclar = (ev: KeyboardEvent) => {
      if (ev.defaultPrevented || pilhaModais.at(-1) !== modal) return
      if (ev.key === 'Escape') {
        ev.preventDefault()
        ev.stopImmediatePropagation()
        fechar.current()
      } else if (ev.key === 'Tab') {
        const elementos = elementosFocaveis(modal)
        const atual = elementos.indexOf(document.activeElement as HTMLElement)
        if (!elementos.length || atual < 0 || (!ev.shiftKey && atual === elementos.length - 1) || (ev.shiftKey && atual === 0)) {
          ev.preventDefault()
          ;(ev.shiftKey ? elementos.at(-1) ?? modal : elementos[0] ?? modal).focus()
        }
      }
    }
    const aoFocar = (ev: FocusEvent) => {
      if (pilhaModais.at(-1) === modal && ev.target instanceof Node && !modal.contains(ev.target)) {
        ;(elementosFocaveis(modal)[0] ?? modal).focus()
      }
    }
    document.addEventListener('keydown', aoTeclar)
    document.addEventListener('focusin', aoFocar)
    return () => {
      document.removeEventListener('keydown', aoTeclar)
      document.removeEventListener('focusin', aoFocar)
      const eraTopo = pilhaModais.at(-1) === modal
      pilhaModais.splice(pilhaModais.indexOf(modal), 1)
      modal.inert = false
      atualizarPilhaModais()
      if (!pilhaModais.length) document.body.style.overflow = overflowAnterior
      if (eraTopo) {
        const topo = pilhaModais.at(-1)
        if (anterior instanceof HTMLElement && anterior.isConnected && !anterior.closest('[inert]') && (!topo || topo.contains(anterior))) anterior.focus()
        else if (topo) (elementosFocaveis(topo)[0] ?? topo).focus()
      }
    }
    // aoFechar muda a cada render do chamador; o efeito depende só da abertura.
  }, [aberto])

  if (!aberto) return null
  return createPortal(
    <div
      className="modal-fundo"
      onMouseDown={(ev) => {
        if (ev.target === ev.currentTarget && pilhaModais.at(-1) === caixa.current) aoFechar()
      }}
    >
      <div className={`modal ${largo ? 'largo' : ''}`} role="dialog" aria-modal="true" aria-labelledby={idTitulo} ref={caixa} tabIndex={-1}>
        <div className="modal-cabecalho">
          <h2 id={idTitulo}>{titulo}</h2>
          <button type="button" className="botao fantasma mini fechar-modal" onClick={aoFechar} aria-label="Fechar">
            <Icone nome="fechar" />
          </button>
        </div>
        {children}
        {rodape && <div className="rodape">{rodape}</div>}
      </div>
    </div>,
    document.body,
  )
}

/** Confirmação para ações destrutivas, com texto específico. */
export function useConfirmacao() {
  const [pedido, setPedido] = useState<{ titulo: string; texto: ReactNode; confirmar: string; aoConfirmar: () => void } | null>(null)
  const elemento = (
    <Modal
      titulo={pedido?.titulo ?? ''}
      aberto={pedido !== null}
      aoFechar={() => setPedido(null)}
      rodape={
        <>
          <button type="button" className="botao" onClick={() => setPedido(null)}>
            Voltar
          </button>
          <button
            type="button"
            className="botao perigo"
            onClick={() => {
              pedido?.aoConfirmar()
              setPedido(null)
            }}
          >
            {pedido?.confirmar}
          </button>
        </>
      }
    >
      <div className="pequeno">{pedido?.texto}</div>
    </Modal>
  )
  return {
    confirmar: (titulo: string, texto: ReactNode, confirmar: string, aoConfirmar: () => void) =>
      setPedido({ titulo, texto, confirmar, aoConfirmar }),
    elemento,
  }
}
