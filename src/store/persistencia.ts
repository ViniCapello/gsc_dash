import {
  SCHEMA_VERSION,
  agoraInstante,
  criarBancoDemonstracao,
  hojeLocal,
  migrarBanco,
  type GscDatabase,
} from '../domain'

// Persistência local da demonstração. Não há sincronização entre computadores ou navegadores;
// limpar os dados do navegador apaga este conteúdo (por isso existe o backup em JSON).

export const CHAVE_DADOS = 'gsc-dashboard:dados:v1'
const PREFIXO_COPIA = 'gsc-dashboard:copia-incompativel:'

export type OrigemCarga = 'salvo' | 'demonstracao'

export interface ResultadoCarga {
  db: GscDatabase
  origem: OrigemCarga
  aviso: string | null
}

function bancoDemonstracao(agora: Date): GscDatabase {
  return criarBancoDemonstracao({ hoje: hojeLocal(agora), agora: agoraInstante(agora) })
}

function pareceBanco(valor: unknown): valor is GscDatabase {
  if (!valor || typeof valor !== 'object') return false
  const v = valor as Partial<GscDatabase>
  return v.ambiente === 'demonstracao' && typeof v.schemaVersion === 'number' && Array.isArray(v.clientes) && !!v.config
}

/**
 * Dados de uma versão anterior do esquema, migrados; null se a estrutura não permitir migrar.
 * A integridade das referências não impede a carga: são os dados em uso neste navegador e o
 * painel já lida com referências ausentes. Ela continua obrigatória ao restaurar um backup.
 */
function migrarSalvo(valor: GscDatabase): GscDatabase | null {
  if (!Number.isInteger(valor.schemaVersion) || valor.schemaVersion < 1 || valor.schemaVersion >= SCHEMA_VERSION) return null
  try {
    return migrarBanco(valor, valor.schemaVersion)
  } catch {
    return null
  }
}

/** Conteúdo gravado por outra aba: na versão atual ou migrado de uma anterior; null se não der para usar. */
export function interpretarSalvo(bruto: string): GscDatabase | null {
  try {
    const valor: unknown = JSON.parse(bruto)
    if (!pareceBanco(valor)) return null
    return valor.schemaVersion === SCHEMA_VERSION ? valor : migrarSalvo(valor)
  } catch {
    return null
  }
}

/** Momento da última gravação neste navegador, por qualquer aba; null se não houver ou não der para ler. */
export function atualizadoEmGravado(): string | null {
  try {
    const bruto = localStorage.getItem(CHAVE_DADOS)
    if (!bruto) return null
    const valor: unknown = JSON.parse(bruto)
    return pareceBanco(valor) ? valor.atualizadoEm : null
  } catch {
    return null
  }
}

export function carregar(agora: Date = new Date()): ResultadoCarga {
  let aviso: string | null = null
  try {
    const bruto = localStorage.getItem(CHAVE_DADOS)
    if (bruto) {
      const valor: unknown = JSON.parse(bruto)
      if (pareceBanco(valor) && valor.schemaVersion === SCHEMA_VERSION) {
        return { db: valor, origem: 'salvo', aviso: null }
      }
      // Versão anterior: migra sem apagar nada e guarda o original, por segurança.
      const migrado = pareceBanco(valor) ? migrarSalvo(valor) : null
      if (migrado) {
        localStorage.setItem(`${PREFIXO_COPIA}${agora.getTime()}`, bruto)
        const gravacao = salvar(migrado)
        return { db: migrado, origem: 'salvo', aviso: gravacao.ok ? null : gravacao.erro }
      }
      // Versão desconhecida: guarda uma cópia antes de recomeçar, para não perder nada.
      localStorage.setItem(`${PREFIXO_COPIA}${agora.getTime()}`, bruto)
      aviso =
        'Os dados salvos neste navegador estão num formato que esta versão não reconhece. ' +
        'Uma cópia foi guardada e a demonstração foi recarregada.'
    }
  } catch {
    aviso = 'Não foi possível ler os dados salvos neste navegador. A demonstração foi recarregada.'
  }
  const db = bancoDemonstracao(agora)
  const gravacao = salvar(db)
  if (!gravacao.ok) aviso = gravacao.erro
  return { db, origem: 'demonstracao', aviso }
}

export function salvar(db: GscDatabase): { ok: true } | { ok: false; erro: string } {
  try {
    localStorage.setItem(CHAVE_DADOS, JSON.stringify(db))
    return { ok: true }
  } catch {
    return {
      ok: false,
      erro: 'Não foi possível salvar neste navegador (modo privado, espaço esgotado ou armazenamento desativado). As alterações valem só até fechar a página.',
    }
  }
}

/** Recria a base demonstrativa a partir de hoje (substitui os dados atuais). */
export function novaDemonstracao(agora: Date = new Date()): GscDatabase {
  return bancoDemonstracao(agora)
}
