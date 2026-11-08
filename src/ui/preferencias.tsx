import { createContext, useCallback, useContext, useState, type ReactNode } from 'react'

// Preferências de exibição deste navegador (não fazem parte dos dados do cliente nem do backup).
const CHAVE = 'gsc-dashboard:preferencias:v1'

interface Preferencias {
  /** Modo de apresentação: oculta valores monetários na tela. */
  ocultarValores: boolean
}

interface ContextoPreferencias extends Preferencias {
  alternarOcultarValores(): void
}

function ler(): Preferencias {
  try {
    const bruto = localStorage.getItem(CHAVE)
    if (bruto) {
      const p = JSON.parse(bruto) as Partial<Preferencias>
      return { ocultarValores: p.ocultarValores === true }
    }
  } catch {
    /* sem preferências salvas */
  }
  return { ocultarValores: false }
}

const Contexto = createContext<ContextoPreferencias | null>(null)

export function PreferenciasProvider({ children }: { children: ReactNode }) {
  const [prefs, setPrefs] = useState<Preferencias>(ler)
  const alternarOcultarValores = useCallback(() => {
    setPrefs((p) => {
      const proximo = { ...p, ocultarValores: !p.ocultarValores }
      try {
        localStorage.setItem(CHAVE, JSON.stringify(proximo))
      } catch {
        /* preferências são opcionais */
      }
      return proximo
    })
  }, [])
  return <Contexto.Provider value={{ ...prefs, alternarOcultarValores }}>{children}</Contexto.Provider>
}

export function usePreferencias(): ContextoPreferencias {
  const c = useContext(Contexto)
  if (!c) throw new Error('usePreferencias precisa estar dentro de <PreferenciasProvider>.')
  return c
}
