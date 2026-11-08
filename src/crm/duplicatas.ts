import type { Cliente, GscDatabase, Id } from '../domain/types'

/** Só dígitos; remove DDI 55 e zero de operadora para comparar números brasileiros. */
export function normalizarTelefone(telefone: string | null | undefined): string | null {
  if (!telefone) return null
  let d = telefone.replace(/\D/g, '')
  if (d.length >= 12 && d.startsWith('55')) d = d.slice(2)
  if (d.length === 11 && d.startsWith('0')) d = d.slice(1)
  if (d.length > 11) d = d.slice(-11)
  return d.length >= 8 ? d : null
}

export function normalizarEmail(email: string | null | undefined): string | null {
  const e = (email ?? '').trim().toLowerCase()
  return e.includes('@') ? e : null
}

export interface SugestaoDuplicata {
  cliente: Cliente
  motivos: ('telefone' | 'email')[]
}

/**
 * Sugere possíveis duplicatas por telefone ou e-mail normalizados. É só uma sugestão:
 * pessoas da mesma família podem compartilhar contato, então nada é mesclado automaticamente.
 */
export function sugerirDuplicatas(
  db: GscDatabase,
  candidato: { id?: Id | null; telefone: string | null; email: string | null },
): SugestaoDuplicata[] {
  const tel = normalizarTelefone(candidato.telefone)
  const mail = normalizarEmail(candidato.email)
  if (!tel && !mail) return []
  const resultado: SugestaoDuplicata[] = []
  for (const c of db.clientes) {
    if (candidato.id && c.id === candidato.id) continue
    const motivos: ('telefone' | 'email')[] = []
    if (tel && normalizarTelefone(c.telefone) === tel) motivos.push('telefone')
    if (mail && normalizarEmail(c.email) === mail) motivos.push('email')
    if (motivos.length) resultado.push({ cliente: c, motivos })
  }
  return resultado
}
