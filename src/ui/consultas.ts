import { useMemo } from 'react'
import {
  criarInstante,
  dataLocalDe,
  ehDataLocalValida,
  horaLocalDe,
  type Categoria,
  type Cliente,
  type GscDatabase,
  type Id,
  type Instant,
  type LocalDate,
  type PrazoTarefa,
  type Responsavel,
} from '../domain'
import { useDb } from '../store'

export interface Mapas {
  clientes: Map<Id, Cliente>
  responsaveis: Map<Id, Responsavel>
  categorias: Map<Id, Categoria>
}

export function criarMapas(db: GscDatabase): Mapas {
  return {
    clientes: new Map(db.clientes.map((c) => [c.id, c])),
    responsaveis: new Map(db.responsaveis.map((r) => [r.id, r])),
    categorias: new Map(db.categorias.map((c) => [c.id, c])),
  }
}

export function useMapas(): Mapas {
  const db = useDb()
  return useMemo(() => criarMapas(db), [db])
}

export function nomeCliente(c: Cliente | null | undefined): string {
  if (!c) return 'Cadastro não encontrado'
  return c.nomePreferido ? `${c.nomePreferido}` : c.nome
}

export function nomeResponsavel(mapas: Mapas, id: Id | null | undefined): string {
  if (!id) return '—'
  return mapas.responsaveis.get(id)?.nome ?? 'Responsável não encontrado'
}

/** Clientes visíveis na lista ativa (arquivados ficam fora, sem perder histórico). */
export function clientesAtivosNaLista(db: GscDatabase): Cliente[] {
  return db.clientes.filter((c) => !c.arquivado).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
}

// ---------- Campos de data/hora (sempre interpretados no fuso America/Sao_Paulo)

export function partesDoInstante(instante: Instant | null | undefined): { data: LocalDate; hora: string } {
  if (!instante) return { data: '', hora: '' }
  return { data: dataLocalDe(instante), hora: horaLocalDe(instante) }
}

export function instanteDosCampos(data: string, hora: string): Instant | null {
  if (!ehDataLocalValida(data) || !/^\d{2}:\d{2}$/.test(hora)) return null
  try {
    return criarInstante(data, hora)
  } catch {
    return null
  }
}

/** Prazo a partir dos campos: sem data → sem prazo; só data → vence no fim do dia; com hora → no instante. */
export function prazoDosCampos(data: string, hora: string): PrazoTarefa | null | 'invalido' {
  if (!data) return null
  if (!ehDataLocalValida(data)) return 'invalido'
  if (!hora) return { tipo: 'data', data }
  const instante = instanteDosCampos(data, hora)
  return instante ? { tipo: 'instante', instante } : 'invalido'
}

export function camposDoPrazo(prazo: PrazoTarefa | null): { data: string; hora: string } {
  if (!prazo) return { data: '', hora: '' }
  if (prazo.tipo === 'data') return { data: prazo.data, hora: '' }
  return partesDoInstante(prazo.instante)
}

export function listaDeTexto(texto: string): string[] {
  return texto
    .split(/[,;\n]/)
    .map((t) => t.trim())
    .filter(Boolean)
}

export function textoOuNull(texto: string): string | null {
  const t = texto.trim()
  return t ? t : null
}
