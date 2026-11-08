import { createContext, useContext, useEffect, useState, useSyncExternalStore, type ReactNode } from 'react'
import { agoraInstante, type GscDatabase, type Instant } from '../domain'
import type { Contexto } from './acoes'
import { CHAVE_DADOS, atualizadoEmGravado, carregar, interpretarSalvo, salvar, type OrigemCarga } from './persistencia'

export interface EstadoStore {
  db: GscDatabase
  origem: OrigemCarga
  aviso: string | null
  erroGravacao: string | null
  /** Última alteração que pode ser desfeita (exclusões); some na alteração seguinte. */
  desfazivel: { rotulo: string } | null
}

export interface OpcoesExecucao {
  /** Texto do aviso com o botão Desfazer (ex.: "Movimento excluído"). */
  desfazer?: string
}

export interface Store {
  obter(): EstadoStore
  assinar(ouvinte: () => void): () => void
  /** Aplica uma ação pura à base, grava no navegador e avisa as telas. */
  executar(acao: (db: GscDatabase, ctx: Contexto) => GscDatabase, opcoes?: OpcoesExecucao): void
  /** Volta a base ao estado anterior à última alteração desfazível. */
  desfazer(): void
  dispensarDesfazer(): void
  /** Substitui a base inteira (restauração de backup, nova demonstração). */
  substituir(db: GscDatabase, aviso?: string | null): void
  dispensarAviso(): void
}

function criarStore(): Store {
  const inicial = carregar()
  let estado: EstadoStore = { ...inicial, erroGravacao: null, desfazivel: null }
  // Base anterior à última alteração desfazível; só vale enquanto nada mais mudou.
  let anterior: GscDatabase | null = null
  const ouvintes = new Set<() => void>()
  const notificar = () => ouvintes.forEach((o) => o())

  const gravar = (db: GscDatabase): string | null => {
    const r = salvar(db)
    return r.ok ? null : r.erro
  }

  // Outra aba deste navegador alterou os dados: recarrega para não sobrescrever.
  window.addEventListener('storage', (ev) => {
    if (ev.key !== CHAVE_DADOS || !ev.newValue) return
    // Aba aberta numa versão anterior grava o esquema antigo: migra antes de usar; ilegível é ignorado.
    const db = interpretarSalvo(ev.newValue)
    if (!db) return
    anterior = null
    estado = { ...estado, db, desfazivel: null }
    notificar()
  })

  return {
    obter: () => estado,
    assinar(ouvinte) {
      ouvintes.add(ouvinte)
      return () => ouvintes.delete(ouvinte)
    },
    executar(acao, opcoes) {
      const agora = agoraInstante()
      const ctx: Contexto = { agora, autorId: estado.db.config.usuarioAtualId }
      const proximo = acao(estado.db, ctx)
      if (proximo === estado.db) return
      const db = { ...proximo, atualizadoEm: agora }
      anterior = opcoes?.desfazer ? estado.db : null
      estado = { ...estado, db, erroGravacao: gravar(db), desfazivel: opcoes?.desfazer ? { rotulo: opcoes.desfazer } : null }
      notificar()
    },
    desfazer() {
      if (!anterior) return
      // Outra aba gravou depois desta exclusão: voltar a base anterior apagaria o que ela gravou.
      if (!estado.erroGravacao && atualizadoEmGravado() !== estado.db.atualizadoEm) {
        anterior = null
        estado = {
          ...estado,
          desfazivel: null,
          aviso: 'Outra aba deste navegador alterou os dados depois da exclusão. O Desfazer foi cancelado para não apagar essa alteração.',
        }
        notificar()
        return
      }
      const db = { ...anterior, atualizadoEm: agoraInstante() }
      anterior = null
      estado = { ...estado, db, erroGravacao: gravar(db), desfazivel: null }
      notificar()
    },
    dispensarDesfazer() {
      if (!estado.desfazivel) return
      anterior = null
      estado = { ...estado, desfazivel: null }
      notificar()
    },
    substituir(db, aviso = null) {
      anterior = null
      estado = { ...estado, db, aviso, erroGravacao: gravar(db), desfazivel: null }
      notificar()
    },
    dispensarAviso() {
      estado = { ...estado, aviso: null }
      notificar()
    },
  }
}

const ContextoStore = createContext<Store | null>(null)

export function StoreProvider({ children }: { children: ReactNode }) {
  const [store] = useState(criarStore)
  return <ContextoStore.Provider value={store}>{children}</ContextoStore.Provider>
}

export function useStore(): Store {
  const store = useContext(ContextoStore)
  if (!store) throw new Error('useStore precisa estar dentro de <StoreProvider>.')
  return store
}

export function useEstadoStore(): EstadoStore {
  const store = useStore()
  return useSyncExternalStore(store.assinar, store.obter)
}

export function useDb(): GscDatabase {
  return useEstadoStore().db
}

/**
 * Hora atual, renovada periodicamente: vencimentos e "Meu dia" se atualizam
 * enquanto o painel está aberto (não há alertas em segundo plano nesta versão).
 */
export function useAgora(intervaloMs = 30_000): Instant {
  const [agora, setAgora] = useState(() => agoraInstante())
  useEffect(() => {
    const id = window.setInterval(() => setAgora(agoraInstante()), intervaloMs)
    return () => window.clearInterval(id)
  }, [intervaloMs])
  return agora
}
