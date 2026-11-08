import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import type { KeyboardEvent } from 'react'
import { createPortal } from 'react-dom'
import { Icone } from './icones'
import type { NomeIcone } from './icones'

export interface ItemMenuMais {
  rotulo: string
  aoAcionar: () => void
  perigo?: boolean
  desabilitado?: boolean
}

export interface MenuMaisProps {
  'aria-label': string
  itens: readonly ItemMenuMais[]
  className?: string
  icone?: NomeIcone
  texto?: string
  variante?: 'fantasma' | 'primario' | 'secundario'
}

export function MenuMais({ 'aria-label': rotulo, itens, className, icone = 'tres-pontos', texto, variante = 'fantasma' }: MenuMaisProps) {
  const id = useId()
  const [aberto, setAberto] = useState(false)
  const botao = useRef<HTMLButtonElement>(null)
  const menu = useRef<HTMLDivElement>(null)
  const iniciarNoFim = useRef(false)
  const itensAtivos = () => Array.from(menu.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]:not(:disabled)') ?? [])

  const fechar = () => {
    setAberto(false)
    botao.current?.focus()
  }

  useLayoutEffect(() => {
    if (!aberto) return
    const posicionar = () => {
      if (!menu.current || !botao.current) return
      const ancora = botao.current.getBoundingClientRect()
      const alturaViewport = document.documentElement.clientHeight
      const larguraViewport = document.documentElement.clientWidth
      const abaixo = alturaViewport - ancora.bottom
      const acima = ancora.top
      const abrirAcima = abaixo < menu.current.scrollHeight && acima > abaixo
      menu.current.style.maxHeight = `${Math.max(0, abrirAcima ? acima : abaixo)}px`
      const tamanho = menu.current.getBoundingClientRect()
      menu.current.style.left = `${Math.max(0, Math.min(ancora.right - tamanho.width, larguraViewport - tamanho.width))}px`
      menu.current.style.top = `${abrirAcima ? Math.max(0, ancora.top - tamanho.height) : ancora.bottom}px`
    }
    posicionar()
    const ativos = itensAtivos()
    ;(iniciarNoFim.current ? ativos.at(-1) : ativos[0])?.focus()
    if (!ativos.length) menu.current?.focus()
    window.addEventListener('resize', posicionar)
    document.addEventListener('scroll', posicionar, true)
    const observador = new ResizeObserver(posicionar)
    if (menu.current) observador.observe(menu.current)
    return () => {
      window.removeEventListener('resize', posicionar)
      document.removeEventListener('scroll', posicionar, true)
      observador.disconnect()
    }
  }, [aberto])

  useEffect(() => {
    if (!aberto) return
    const aoSair = (ev: Event) => {
      if (ev.target instanceof Node && !menu.current?.contains(ev.target) && !botao.current?.contains(ev.target)) setAberto(false)
    }
    document.addEventListener('pointerdown', aoSair)
    document.addEventListener('focusin', aoSair)
    return () => {
      document.removeEventListener('pointerdown', aoSair)
      document.removeEventListener('focusin', aoSair)
    }
  }, [aberto])

  const aoTeclar = (ev: KeyboardEvent<HTMLDivElement>) => {
    if (ev.key === 'Escape') {
      ev.preventDefault()
      ev.stopPropagation()
      fechar()
    } else if (ev.key === 'Tab') {
      // O próximo destino segue a ordem do acionador, mesmo com o portal aberto.
      fechar()
    } else if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(ev.key)) {
      ev.preventDefault()
      const ativos = itensAtivos()
      const atual = ativos.indexOf(document.activeElement as HTMLButtonElement)
      const indice = ev.key === 'Home' ? 0 : ev.key === 'End' ? ativos.length - 1 :
        (atual + (ev.key === 'ArrowDown' ? 1 : -1) + ativos.length) % ativos.length
      ativos[indice]?.focus()
    }
  }

  return (
    <>
      <button ref={botao} id={`${id}-botao`} type="button" className={`botao ${variante} botao-menu-mais${texto ? ' botao-menu-mais-texto' : ''} ${className ?? ''}`}
        aria-label={rotulo} aria-haspopup="menu" aria-expanded={aberto} aria-controls={aberto ? `${id}-menu` : undefined}
        onClick={(ev) => { ev.stopPropagation(); iniciarNoFim.current = false; setAberto(!aberto) }}
        onKeyDown={(ev) => {
          if (ev.key === 'Escape' && aberto) {
            ev.preventDefault()
            ev.stopPropagation()
            fechar()
          } else if (ev.key === 'Tab' && aberto) {
            fechar()
          } else if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') {
            ev.preventDefault()
            iniciarNoFim.current = ev.key === 'ArrowUp'
            setAberto(true)
          }
        }}>
        <Icone nome={icone} />
        {texto && <span>{texto}</span>}
      </button>
      {aberto && createPortal(
        <div ref={menu} id={`${id}-menu`} role="menu" aria-labelledby={`${id}-botao`} tabIndex={-1}
          className="menu-acoes" onKeyDown={aoTeclar}>
          {itens.map((item, i) => (
            <button key={i} type="button" role="menuitem" tabIndex={-1}
              className={`menu-acoes-item ${item.perigo ? 'perigo' : ''}`} disabled={item.desabilitado}
              aria-disabled={item.desabilitado || undefined}
              onClick={(ev) => { ev.stopPropagation(); fechar(); item.aoAcionar() }}>
              {item.rotulo}
            </button>
          ))}
        </div>,
        // Dentro do diálogo, o portal também participa da contenção de foco.
        botao.current?.closest('[role="dialog"]') ?? document.body,
      )}
    </>
  )
}
