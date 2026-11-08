import type { Cents, EtapaFunil, Oportunidade } from '../domain'

export interface HonorariosEtapa {
  quantidade: number
  /** Soma dos honorários informados; propostas sem valor ficam fora da soma. */
  honorarios: Cents
  semValor: number
}

/** Quantidade e honorário proposto por etapa (só as etapas presentes na lista). */
export function honorariosPorEtapa(oportunidades: Oportunidade[]): Map<EtapaFunil, HonorariosEtapa> {
  const mapa = new Map<EtapaFunil, HonorariosEtapa>()
  for (const o of oportunidades) {
    const e = mapa.get(o.etapa) ?? { quantidade: 0, honorarios: 0, semValor: 0 }
    e.quantidade++
    if (o.valorProposta === null) e.semValor++
    else e.honorarios += o.valorProposta
    mapa.set(o.etapa, e)
  }
  return mapa
}
