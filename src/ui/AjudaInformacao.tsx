import { useEffect, useId, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { Icone } from './icones'

/** Disclosure sem roubar foco; a cópia para impressão independe da abertura. */
export function AjudaInformacao({ children, rotuloId }: { children: ReactNode; rotuloId: string }) {
  const id = useId()
  const [aberta, setAberta] = useState(false)
  const botao = useRef<HTMLButtonElement>(null)
  const painel = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!aberta) return
    const aoTeclar = (ev: KeyboardEvent) => {
      if (ev.key !== 'Escape' || ev.defaultPrevented) return
      if (document.activeElement?.closest('[role="menu"]')) return
      const dialogo = botao.current?.closest('[role="dialog"]') ?? null
      const dialogoFocado = document.activeElement?.closest('[role="dialog"]') ?? null
      if (dialogo !== dialogoFocado || botao.current?.closest('[inert]')) return
      ev.preventDefault()
      ev.stopImmediatePropagation()
      setAberta(false)
      botao.current?.focus()
    }
    const aoClicar = (ev: PointerEvent) => {
      if (ev.target instanceof Node && !botao.current?.contains(ev.target) && !painel.current?.contains(ev.target)) setAberta(false)
    }
    // No diálogo, consome Esc antes do listener global do Modal.
    document.addEventListener('keydown', aoTeclar, true)
    document.addEventListener('pointerdown', aoClicar)
    return () => {
      document.removeEventListener('keydown', aoTeclar, true)
      document.removeEventListener('pointerdown', aoClicar)
    }
  }, [aberta])

  return (
    <>
      <button ref={botao} type="button" className="botao fantasma botao-informacao nao-imprimir"
        aria-labelledby={`${id}-rotulo ${rotuloId}`} aria-expanded={aberta} aria-controls={`${id}-painel`}
        onClick={() => setAberta(!aberta)}>
        <span id={`${id}-rotulo`} className="visualmente-oculto">Informações sobre</span>
        <Icone nome="informacao" />
      </button>
      <div ref={painel} id={`${id}-painel`} className="painel-informacao nao-imprimir" hidden={!aberta}>
        {children}
      </div>
      <div className="so-impressao ajuda-impressao">{children}</div>
    </>
  )
}
