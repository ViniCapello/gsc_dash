// Formatação para exibição. Os cálculos ficam em src/domain e src/crm;
// aqui só se transforma valores já calculados em texto em português do Brasil.

const FUSO = 'America/Sao_Paulo'

const moeda = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
const moedaCompacta = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
  notation: 'compact',
  maximumFractionDigits: 1,
})
const numero = new Intl.NumberFormat('pt-BR')
const dataHora = new Intl.DateTimeFormat('pt-BR', {
  timeZone: FUSO,
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
})
const hora = new Intl.DateTimeFormat('pt-BR', { timeZone: FUSO, hour: '2-digit', minute: '2-digit' })
const diaSemanaCurto = new Intl.DateTimeFormat('pt-BR', { timeZone: 'UTC', weekday: 'short' })

const MESES_CURTOS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']
const MESES_LONGOS = [
  'janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho',
  'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro',
]

export const VALOR_OCULTO = 'R$ ••••'
export const TRACO = '—'

export interface OpcoesMoeda {
  ocultar?: boolean
  compacto?: boolean
  /** Mostra "+" antes de valores positivos (variações). */
  sinal?: boolean
}

/** Formata centavos em reais. `null`/`undefined` (desconhecido) vira "—", nunca "R$ 0,00". */
export function formatarMoeda(centavos: number | null | undefined, opcoes: OpcoesMoeda = {}): string {
  if (centavos === null || centavos === undefined || Number.isNaN(centavos)) return TRACO
  if (opcoes.ocultar) return VALOR_OCULTO
  const reais = centavos / 100
  const texto = opcoes.compacto ? moedaCompacta.format(reais) : moeda.format(reais)
  return opcoes.sinal && centavos > 0 ? `+${texto}` : texto
}

export function formatarNumero(n: number | null | undefined): string {
  if (n === null || n === undefined || Number.isNaN(n)) return TRACO
  return numero.format(n)
}

/** 'AAAA-MM-DD' → 'DD/MM/AAAA' sem passar por Date (evita deslocamento de fuso). */
export function formatarData(data: string | null | undefined): string {
  if (!data) return TRACO
  const [a, m, d] = data.slice(0, 10).split('-')
  if (!a || !m || !d) return data
  return `${d}/${m}/${a}`
}

/** Instante ISO → 'DD/MM/AAAA HH:mm' no fuso de São Paulo. */
export function formatarDataHora(instante: string | null | undefined): string {
  if (!instante) return TRACO
  const t = Date.parse(instante)
  if (Number.isNaN(t)) return instante
  return dataHora.format(t).replace(',', '')
}

export function formatarHora(instante: string | null | undefined): string {
  if (!instante) return TRACO
  const t = Date.parse(instante)
  return Number.isNaN(t) ? instante : hora.format(t)
}

/** 'AAAA-MM' → 'nov/2026'. */
export function formatarMes(mes: string | null | undefined): string {
  if (!mes) return TRACO
  const [a, m] = mes.split('-')
  const i = Number(m) - 1
  return MESES_CURTOS[i] ? `${MESES_CURTOS[i]}/${a}` : mes
}

/** 'AAAA-MM' → 'novembro de 2026'. */
export function formatarMesLongo(mes: string | null | undefined): string {
  if (!mes) return TRACO
  const [a, m] = mes.split('-')
  const i = Number(m) - 1
  return MESES_LONGOS[i] ? `${MESES_LONGOS[i]} de ${a}` : mes
}

/** Dia da semana abreviado de uma data local ('AAAA-MM-DD'). */
export function formatarDiaSemana(data: string): string {
  return diaSemanaCurto.format(Date.parse(`${data}T12:00:00Z`)).replace('.', '')
}

/** Percentual já em pontos percentuais (12.5 → "12,5%"). */
export function formatarPercentual(pct: number | null | undefined, casas = 2): string {
  if (pct === null || pct === undefined || Number.isNaN(pct) || !Number.isFinite(pct)) return TRACO
  return `${pct.toLocaleString('pt-BR', { maximumFractionDigits: casas, minimumFractionDigits: 0 })}%`
}

/** Fração (0,125) → "12,5%". */
export function formatarFracao(fracao: number | null | undefined, casas = 1): string {
  if (fracao === null || fracao === undefined || !Number.isFinite(fracao)) return TRACO
  return formatarPercentual(fracao * 100, casas)
}

/** Pontos-base (5000) → "50%". */
export function formatarBp(bp: number | null | undefined): string {
  if (bp === null || bp === undefined) return TRACO
  return formatarPercentual(bp / 100, 2)
}

export function plural(n: number, singular: string, pluralForma: string): string {
  return `${formatarNumero(n)} ${n === 1 ? singular : pluralForma}`
}

/** Centavos → texto para campo de formulário ("1234,56"), sem separador de milhar. */
export function centavosParaCampo(centavos: number | null | undefined): string {
  if (centavos === null || centavos === undefined) return ''
  const negativo = centavos < 0
  const abs = Math.abs(centavos)
  const texto = `${Math.trunc(abs / 100)},${String(abs % 100).padStart(2, '0')}`
  return negativo ? `-${texto}` : texto
}

/** Pontos-base → texto de campo ("33,33"). */
export function bpParaCampo(bp: number | null | undefined): string {
  if (bp === null || bp === undefined) return ''
  return (bp / 100).toLocaleString('pt-BR', { maximumFractionDigits: 2, useGrouping: false })
}

/** Normaliza texto para busca: minúsculas e sem acentos. */
export function normalizarBusca(texto: string | null | undefined): string {
  return (texto ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim()
}
