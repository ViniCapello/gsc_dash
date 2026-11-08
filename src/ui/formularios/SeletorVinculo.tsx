import type { GscDatabase, Id, TipoVinculo, Vinculo } from '../../domain'
import { formatarDataHora } from '../formato'
import { MODALIDADES_DIVIDA, TIPOS_VINCULO } from '../rotulos'

interface OpcaoVinculo {
  valor: string
  rotulo: string
  grupo: string
}

/** Opções de vínculo de um cliente: metas, dívidas, imóveis, oportunidades e reuniões. */
export function opcoesDeVinculo(db: GscDatabase, clienteId: Id | null, tipos: TipoVinculo[]): OpcaoVinculo[] {
  if (!clienteId) return []
  const opcoes: OpcaoVinculo[] = []
  if (tipos.includes('meta'))
    for (const m of db.metas.filter((m) => m.clienteId === clienteId))
      opcoes.push({ valor: `meta:${m.id}`, rotulo: m.nome, grupo: TIPOS_VINCULO.meta })
  if (tipos.includes('divida'))
    for (const d of db.dividas.filter((d) => d.clienteId === clienteId))
      opcoes.push({ valor: `divida:${d.id}`, rotulo: `${d.credor} (${MODALIDADES_DIVIDA[d.modalidade]})`, grupo: TIPOS_VINCULO.divida })
  if (tipos.includes('imovel')) {
    const ids = new Set(db.participacoesImovel.filter((p) => p.clienteId === clienteId).map((p) => p.imovelId))
    for (const i of db.imoveis.filter((i) => ids.has(i.id)))
      opcoes.push({ valor: `imovel:${i.id}`, rotulo: i.apelido, grupo: TIPOS_VINCULO.imovel })
  }
  if (tipos.includes('oportunidade'))
    for (const o of db.oportunidades.filter((o) => o.clienteId === clienteId))
      opcoes.push({ valor: `oportunidade:${o.id}`, rotulo: o.servico, grupo: TIPOS_VINCULO.oportunidade })
  if (tipos.includes('reuniao'))
    for (const e of db.eventos.filter((e) => e.clienteId === clienteId && e.tipo === 'reuniao'))
      opcoes.push({ valor: `reuniao:${e.id}`, rotulo: `${e.titulo} (${formatarDataHora(e.inicio)})`, grupo: TIPOS_VINCULO.reuniao })
  return opcoes
}

export function vinculoParaValor(v: Vinculo | null): string {
  return v ? `${v.tipo}:${v.id}` : ''
}

export function valorParaVinculo(valor: string): Vinculo | null {
  if (!valor) return null
  const [tipo, ...resto] = valor.split(':')
  return { tipo: tipo as TipoVinculo, id: resto.join(':') }
}

export function descreverVinculo(db: GscDatabase, v: Vinculo | null): string | null {
  if (!v) return null
  const nome =
    v.tipo === 'meta'
      ? db.metas.find((m) => m.id === v.id)?.nome
      : v.tipo === 'divida'
        ? db.dividas.find((d) => d.id === v.id)?.credor
        : v.tipo === 'imovel'
          ? db.imoveis.find((i) => i.id === v.id)?.apelido
          : v.tipo === 'oportunidade'
            ? db.oportunidades.find((o) => o.id === v.id)?.servico
            : db.eventos.find((e) => e.id === v.id)?.titulo
  return `${TIPOS_VINCULO[v.tipo]}: ${nome ?? 'registro não encontrado'}`
}

export function SeletorVinculo({
  db,
  clienteId,
  tipos,
  valor,
  aoMudar,
}: {
  db: GscDatabase
  clienteId: Id | null
  tipos: TipoVinculo[]
  valor: string
  aoMudar: (valor: string) => void
}) {
  const opcoes = opcoesDeVinculo(db, clienteId, tipos)
  const grupos = [...new Set(opcoes.map((o) => o.grupo))]
  return (
    <select value={valor} onChange={(e) => aoMudar(e.target.value)} disabled={!clienteId}>
      <option value="">Sem vínculo</option>
      {grupos.map((g) => (
        <optgroup key={g} label={g}>
          {opcoes
            .filter((o) => o.grupo === g)
            .map((o) => (
              <option key={o.valor} value={o.valor}>
                {o.rotulo}
              </option>
            ))}
        </optgroup>
      ))}
    </select>
  )
}
