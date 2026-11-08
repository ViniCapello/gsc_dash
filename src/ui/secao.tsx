import { createContext, useContext, type ReactNode } from 'react'
import { Link } from './rotas'

// Abas da seção atual (ex.: Meu dia: Hoje · Tarefas · Agenda), fornecidas pela casca (App.tsx)
// e desenhadas logo abaixo do título da página pelo CabecalhoPagina: a mesma anatomia em toda
// seção agrupada e na ficha (título → abas).

export interface AbaDaSecao {
  caminho: string
  rotulo: string
  ativa: boolean
}

export interface DadosSecao {
  rotulo: string
  abas: AbaDaSecao[]
}

const ContextoSecao = createContext<DadosSecao | null>(null)

export function ProvedorSecao({ secao, children }: { secao: DadosSecao | null; children: ReactNode }) {
  return <ContextoSecao.Provider value={secao}>{children}</ContextoSecao.Provider>
}

/** Navegação entre as telas da seção. Não desenha nada fora de uma seção com abas. */
export function AbasSecao() {
  const secao = useContext(ContextoSecao)
  if (!secao || secao.abas.length === 0) return null
  return (
    <nav className="subnav" aria-label={`Telas de ${secao.rotulo}`}>
      {secao.abas.map((a) => (
        <Link key={a.caminho} para={a.caminho} aria-current={a.ativa ? 'page' : undefined}>
          {a.rotulo}
        </Link>
      ))}
    </nav>
  )
}
