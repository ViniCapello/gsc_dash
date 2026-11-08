import { useSyncExternalStore, type AnchorHTMLAttributes, type ReactNode } from 'react'

// Roteamento por hash (#/clientes/cli_01?aba=dividas): funciona abrindo o index.html
// localmente, sem servidor configurado, e mantém o estado da tela no endereço.

export interface Rota {
  /** Segmentos do caminho, sem barras: '#/clientes/cli_01' → ['clientes', 'cli_01'] */
  caminho: string[]
  params: URLSearchParams
  /** Caminho completo, com consulta, sem o '#'. */
  bruto: string
}

function lerHash(): string {
  const h = window.location.hash.replace(/^#/, '')
  return h.startsWith('/') ? h : `/${h}`
}

function assinar(aoMudar: () => void): () => void {
  window.addEventListener('hashchange', aoMudar)
  return () => window.removeEventListener('hashchange', aoMudar)
}

export function analisarRota(bruto: string): Rota {
  const [caminho = '/', consulta = ''] = bruto.split('?')
  return {
    caminho: caminho.split('/').filter(Boolean).map(decodeURIComponent),
    params: new URLSearchParams(consulta),
    bruto,
  }
}

export function useRota(): Rota {
  const bruto = useSyncExternalStore(assinar, lerHash, () => '/')
  return analisarRota(bruto)
}

export function hrefDe(caminho: string): string {
  return `#${caminho.startsWith('/') ? caminho : `/${caminho}`}`
}

export function navegar(caminho: string, opcoes: { substituir?: boolean } = {}): void {
  const destino = hrefDe(caminho)
  if (opcoes.substituir) {
    window.history.replaceState(null, '', destino)
    window.dispatchEvent(new HashChangeEvent('hashchange'))
  } else {
    window.location.hash = destino.slice(1)
  }
}

/** Monta um caminho com parâmetros, omitindo os vazios. */
export function comParametros(caminho: string, params: Record<string, string | null | undefined>): string {
  const p = new URLSearchParams()
  for (const [k, v] of Object.entries(params)) if (v) p.set(k, v)
  const consulta = p.toString()
  return consulta ? `${caminho}?${consulta}` : caminho
}

/** Atualiza um parâmetro da rota atual sem criar nova entrada no histórico. */
export function definirParametro(rota: Rota, chave: string, valor: string | null): void {
  definirParametros(rota, { [chave]: valor })
}

/** Atualiza vários parâmetros de uma vez (evita que uma alteração sobrescreva a outra). */
export function definirParametros(rota: Rota, valores: Record<string, string | null>): void {
  const p = new URLSearchParams(rota.params)
  for (const [chave, valor] of Object.entries(valores)) {
    if (valor) p.set(chave, valor)
    else p.delete(chave)
  }
  const consulta = p.toString()
  const caminho = `/${rota.caminho.map(encodeURIComponent).join('/')}`
  navegar(consulta ? `${caminho}?${consulta}` : caminho, { substituir: true })
}

interface PropsLink extends Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'href'> {
  para: string
  children: ReactNode
}

export function Link({ para, children, ...resto }: PropsLink) {
  return (
    <a href={hrefDe(para)} {...resto}>
      {children}
    </a>
  )
}
